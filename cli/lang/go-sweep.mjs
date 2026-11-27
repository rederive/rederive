// rdv sweep, for Go: a report of the state that code running at once can reach. This file carries the Go program as text (rdv
// ships as one bundle) and runs it. The program is standard library only and reads names, not types, so what it prints are
// candidates and claims for someone to check, never a proof: see the note at the top of its output.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const go = () => process.env.RDV_GO || 'go';

/** The Go module at or above a directory. */
export function goModuleAt(dir) { let d = dir; for (;;) { if (existsSync(join(d, 'go.mod'))) return d; const up = dirname(d); if (up === d) return null; d = up; } }

/** Build the sweep beside the module (in a module of its own, so it is no part of the project's build) and run it. → { code, out } */
export function sweepGo(moduleDir) {
  const dir = join(moduleDir, '.rederive', 'sweep'); mkdirSync(dir, { recursive: true });
  const put = (name, text) => { const f = join(dir, name); let old = null; try { old = readFileSync(f, 'utf8'); } catch { /* not there yet */ } if (old !== text) writeFileSync(f, text); };
  put('main.go', SWEEP_GO); put('go.mod', 'module rdvsweep\n\ngo 1.21\n'); put('.gitignore', 'sweep\n');
  const b = spawnSync(go(), ['build', '-o', 'sweep', '.'], { cwd: dir, encoding: 'utf8', timeout: 300000 });
  if (b.error) return { code: 2, out: `Go is not installed (${go()} does not run). Install Go, or set RDV_GO to the one to use\n` };
  if (b.status !== 0) return { code: 2, out: `the sweep does not build: ${(b.stderr || b.stdout).trim().split('\n').slice(0, 3).join(' | ')}\n` };
  const r = spawnSync(join(dir, 'sweep'), [moduleDir], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 300000 });
  return { code: r.status ?? 2, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

export const SWEEP_GO = `// A first, report-only sweep of a Go module for shared state that concurrent code can reach. Standard library only, and
// syntactic: names are matched, types are not resolved, so a method called through an interface or a value is not followed.
package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type access struct {
	fn, kind, pos string
	locked        bool
}
type fnInfo struct {
	name, pos string
	calls     map[string]bool
	locks     map[string]bool
	isInit    bool
}

var (
	fset     = token.NewFileSet()
	modPath  string
	pkgVars  = map[string]map[string]string{} // pkg import path -> var name -> position
	funcs    = map[string]*fnInfo{}
	accesses = map[string][]access{} // "pkg.Var" -> accesses
	entries  = map[string]string{}    // function started concurrently -> how
	pkgImports = map[string]map[string]bool{} // module package -> module packages it imports
	mains      = []string{}                    // packages named main
	fnPkg      = map[string]string{}           // function -> its package
	mutexTypes = map[string]string{}           // "pkg.Type" -> name of its mutex field
	fieldUse   = map[string][]fieldAccess{}    // "pkg.Type.method" -> receiver fields it touches
	recvOf     = map[string]string{}           // method -> "pkg.Type"
	selfCalls  = map[string][]string{}         // method -> methods of the same type it calls on its receiver
)

type fieldAccess struct{ field, kind, pos string }

func short(p string) string { return strings.TrimPrefix(strings.TrimPrefix(p, modPath), "/") }
func at(p token.Pos) string {
	x := fset.Position(p)
	return fmt.Sprintf("%s:%d", x.Filename, x.Line)
}
func exprText(e ast.Expr) string {
	switch x := e.(type) {
	case *ast.Ident:
		return x.Name
	case *ast.SelectorExpr:
		return exprText(x.X) + "." + x.Sel.Name
	case *ast.StarExpr:
		return exprText(x.X)
	case *ast.CallExpr:
		return exprText(x.Fun) + "()"
	}
	return "?"
}

type parsed struct {
	pkg  string
	file *ast.File
}

func main() {
	root, _ := filepath.Abs(os.Args[1])
	mod, _ := os.ReadFile(filepath.Join(root, "go.mod"))
	for _, l := range strings.Split(string(mod), "\\n") {
		if strings.HasPrefix(l, "module ") {
			modPath = strings.TrimSpace(strings.TrimPrefix(l, "module "))
		}
	}
	var files []parsed
	filepath.Walk(root, func(p string, info os.FileInfo, err error) error {
		if err != nil {
			return nil
		}
		if info.IsDir() && (strings.HasPrefix(info.Name(), ".") && p != root || info.Name() == "vendor" || info.Name() == "testdata") {
			return filepath.SkipDir
		}
		if !strings.HasSuffix(p, ".go") || strings.HasSuffix(p, "_test.go") {
			return nil
		}
		rel, _ := filepath.Rel(root, p)
		f, err := parser.ParseFile(fset, rel, mustRead(p), parser.SkipObjectResolution)
		if err != nil {
			return nil
		}
		dir := filepath.ToSlash(filepath.Dir(rel))
		pkg := modPath
		if dir != "." {
			pkg = modPath + "/" + dir
		}
		files = append(files, parsed{pkg, f})
		if f.Name.Name == "main" && !contains(mains, pkg) {
			mains = append(mains, pkg)
		}
		if pkgImports[pkg] == nil {
			pkgImports[pkg] = map[string]bool{}
		}
		for _, im := range f.Imports {
			if p := strings.Trim(im.Path.Value, \`"\`); strings.HasPrefix(p, modPath) {
				pkgImports[pkg][p] = true
			}
		}
		return nil
	})
	for _, pf := range files { // struct types that hold a mutex
		for _, d := range pf.file.Decls {
			g, ok := d.(*ast.GenDecl)
			if !ok || g.Tok != token.TYPE {
				continue
			}
			for _, sp := range g.Specs {
				ts := sp.(*ast.TypeSpec)
				st, ok := ts.Type.(*ast.StructType)
				if !ok {
					continue
				}
				for _, f := range st.Fields.List {
					if t := exprText(f.Type); t == "sync.Mutex" || t == "sync.RWMutex" {
						name := "(embedded)"
						if len(f.Names) > 0 {
							name = f.Names[0].Name
						}
						mutexTypes[short(pf.pkg)+"."+ts.Name.Name] = name
					}
				}
			}
		}
	}
	for _, pf := range files { // package-level variables
		for _, d := range pf.file.Decls {
			g, ok := d.(*ast.GenDecl)
			if !ok || g.Tok != token.VAR {
				continue
			}
			for _, s := range g.Specs {
				for _, n := range s.(*ast.ValueSpec).Names {
					if n.Name == "_" {
						continue
					}
					if pkgVars[pf.pkg] == nil {
						pkgVars[pf.pkg] = map[string]string{}
					}
					pkgVars[pf.pkg][n.Name] = at(n.Pos())
				}
			}
		}
	}
	for _, pf := range files {
		imports := map[string]string{}
		for _, im := range pf.file.Imports {
			path := strings.Trim(im.Path.Value, \`"\`)
			if !strings.HasPrefix(path, modPath) {
				continue
			}
			name := filepath.Base(path)
			if im.Name != nil {
				name = im.Name.Name
			}
			imports[name] = path
		}
		for _, d := range pf.file.Decls {
			fd, ok := d.(*ast.FuncDecl)
			if !ok || fd.Body == nil {
				continue
			}
			name := short(pf.pkg) + "." + fd.Name.Name
			if fd.Recv != nil && len(fd.Recv.List) > 0 {
				name = short(pf.pkg) + "." + exprText(fd.Recv.List[0].Type) + "." + fd.Name.Name
			}
			if short(pf.pkg) == "" {
				name = "main." + strings.TrimPrefix(name, ".")
			}
			fnPkg[name] = pf.pkg
			if fd.Recv != nil && len(fd.Recv.List) > 0 {
				typ := short(pf.pkg) + "." + exprText(fd.Recv.List[0].Type)
				recvOf[name] = typ
				if len(fd.Recv.List[0].Names) > 0 {
					recordFields(name, typ, fd.Recv.List[0].Names[0].Name, fd.Body)
				}
			}
			walkFunc(name, fd.Body, pf.pkg, imports, fd.Name.Name == "init" && fd.Recv == nil, paramNames(fd))
		}
	}
	report()
}

func mustRead(p string) []byte { b, _ := os.ReadFile(p); return b }
func contains(l []string, x string) bool {
	for _, y := range l {
		if x == y {
			return true
		}
	}
	return false
}

// recordFields notes which fields of its receiver a method reads and writes, and which other methods it calls on it.
func recordFields(name, typ, recv string, body *ast.BlockStmt) {
	written := map[ast.Node]bool{}
	field := func(e ast.Expr) (string, bool) { // recv.f, recv.f[k], recv.f.g -> f
		for {
			switch x := e.(type) {
			case *ast.SelectorExpr:
				if id, ok := x.X.(*ast.Ident); ok && id.Name == recv {
					return x.Sel.Name, true
				}
				e = x.X
			case *ast.IndexExpr:
				e = x.X
			case *ast.StarExpr:
				e = x.X
			default:
				return "", false
			}
		}
	}
	ast.Inspect(body, func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.AssignStmt:
			for _, l := range x.Lhs {
				if f, ok := field(l); ok {
					fieldUse[name] = append(fieldUse[name], fieldAccess{f, "writes", at(l.Pos())})
					ast.Inspect(l, func(m ast.Node) bool { written[m] = true; return true })
				}
			}
		case *ast.IncDecStmt:
			if f, ok := field(x.X); ok {
				fieldUse[name] = append(fieldUse[name], fieldAccess{f, "writes", at(x.X.Pos())})
				ast.Inspect(x.X, func(m ast.Node) bool { written[m] = true; return true })
			}
		case *ast.CallExpr:
			if sel, ok := x.Fun.(*ast.SelectorExpr); ok {
				if id, ok := sel.X.(*ast.Ident); ok && id.Name == recv {
					selfCalls[name] = append(selfCalls[name], typ+"."+sel.Sel.Name)
					written[sel] = true
				}
				if id, ok := x.Fun.(*ast.Ident); ok && id.Name == "delete" && len(x.Args) > 0 {
					_ = id
				}
			}
			if id, ok := x.Fun.(*ast.Ident); ok && (id.Name == "delete" || id.Name == "clear") && len(x.Args) > 0 {
				if f, ok := field(x.Args[0]); ok {
					fieldUse[name] = append(fieldUse[name], fieldAccess{f, "writes", at(x.Args[0].Pos())})
					ast.Inspect(x.Args[0], func(m ast.Node) bool { written[m] = true; return true })
				}
			}
		case *ast.SelectorExpr:
			if written[n] {
				return true
			}
			if id, ok := x.X.(*ast.Ident); ok && id.Name == recv {
				fieldUse[name] = append(fieldUse[name], fieldAccess{x.Sel.Name, "reads", at(x.Pos())})
			}
		}
		return true
	})
}

func paramNames(fd *ast.FuncDecl) map[string]bool {
	out := map[string]bool{}
	add := func(fl *ast.FieldList) {
		if fl == nil {
			return
		}
		for _, f := range fl.List {
			for _, n := range f.Names {
				out[n.Name] = true
			}
		}
	}
	add(fd.Recv)
	add(fd.Type.Params)
	add(fd.Type.Results)
	return out
}

var litCount = 0

// walkFunc records what one function body reads, writes, calls, locks and starts. A function literal started with \`go\` is its
// own entry; any other literal is part of the function it is written in.
func walkFunc(name string, body *ast.BlockStmt, pkg string, imports map[string]string, isInit bool, locals map[string]bool) {
	fi := &fnInfo{name: name, pos: at(body.Pos()), calls: map[string]bool{}, locks: map[string]bool{}, isInit: isInit}
	funcs[name] = fi
	local := map[string]bool{}
	for k := range locals {
		local[k] = true
	}
	ast.Inspect(body, func(n ast.Node) bool { // names declared inside shadow a package variable of the same name
		switch x := n.(type) {
		case *ast.AssignStmt:
			if x.Tok == token.DEFINE {
				for _, l := range x.Lhs {
					if id, ok := l.(*ast.Ident); ok {
						local[id.Name] = true
					}
				}
			}
		case *ast.ValueSpec:
			for _, id := range x.Names {
				local[id.Name] = true
			}
		case *ast.RangeStmt:
			if x.Tok == token.DEFINE {
				for _, e := range []ast.Expr{x.Key, x.Value} {
					if id, ok := e.(*ast.Ident); ok {
						local[id.Name] = true
					}
				}
			}
		}
		return true
	})
	shared := func(e ast.Expr) string { // the package-level variable an expression names at its root, or ""
		for {
			switch x := e.(type) {
			case *ast.Ident:
				if !local[x.Name] && pkgVars[pkg][x.Name] != "" {
					return short(pkg) + "." + x.Name
				}
				return ""
			case *ast.SelectorExpr:
				if id, ok := x.X.(*ast.Ident); ok && !local[id.Name] {
					if p, ok := imports[id.Name]; ok && pkgVars[p][x.Sel.Name] != "" {
						return short(p) + "." + x.Sel.Name
					}
				}
				e = x.X
			case *ast.IndexExpr:
				e = x.X
			case *ast.StarExpr:
				e = x.X
			case *ast.ParenExpr:
				e = x.X
			default:
				return ""
			}
		}
	}
	direct := func(e ast.Expr) bool { // the variable itself, not something reached through it
		switch x := e.(type) {
		case *ast.Ident:
			return true
		case *ast.SelectorExpr:
			id, ok := x.X.(*ast.Ident)
			_, isPkg := imports[exprText(x.X)]
			return ok && isPkg && !local[id.Name]
		}
		return false
	}
	written := map[ast.Expr]bool{}
	note := func(v, kind string, pos token.Pos) {
		accesses[v] = append(accesses[v], access{fn: name, kind: kind, pos: at(pos)})
	}
	var visit func(n ast.Node) bool
	visit = func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.GoStmt:
			if lit, ok := x.Call.Fun.(*ast.FuncLit); ok {
				litCount++
				child := fmt.Sprintf("%s.go#%d", name, litCount)
				entries[child] = "go func literal at " + at(x.Pos())
				walkFunc(child, lit.Body, pkg, imports, false, local)
				for _, a := range x.Call.Args {
					ast.Inspect(a, visit)
				}
				return false
			}
			if t := callee(x.Call.Fun, pkg, imports, local); t != "" {
				entries[t] = "go statement at " + at(x.Pos())
			}
		case *ast.AssignStmt:
			for _, l := range x.Lhs {
				if v := shared(l); v != "" {
					written[l] = true
					if direct(l) {
						note(v, "WRITE", l.Pos())
					} else {
						note(v, "write through", l.Pos())
					}
				}
			}
		case *ast.IncDecStmt:
			if v := shared(x.X); v != "" {
				written[x.X] = true
				note(v, "WRITE", x.X.Pos())
			}
		case *ast.UnaryExpr:
			if x.Op == token.AND {
				if v := shared(x.X); v != "" {
					written[x.X] = true
					note(v, "address taken", x.X.Pos())
				}
			}
		case *ast.CallExpr:
			if sel, ok := x.Fun.(*ast.SelectorExpr); ok && (sel.Sel.Name == "Lock" || sel.Sel.Name == "RLock") {
				fi.locks[exprText(sel.X)] = true
			}
			if t := callee(x.Fun, pkg, imports, local); t != "" {
				fi.calls[t] = true
			}
			for _, a := range x.Args { // a function handed to something else may be called later, on another goroutine
				if t := callee(a, pkg, imports, local); t != "" && funcsLater[t] == "" {
					funcsLater[t] = "handed to " + exprText(x.Fun) + " at " + at(a.Pos())
				}
			}
		case *ast.Ident, *ast.SelectorExpr:
			e := n.(ast.Expr)
			if written[e] {
				return false
			}
			if v := shared(e); v != "" && direct(e) {
				note(v, "read", e.Pos())
				return false
			}
		}
		return true
	}
	ast.Inspect(body, visit)
}

var funcsLater = map[string]string{}

func callee(e ast.Expr, pkg string, imports map[string]string, local map[string]bool) string {
	switch x := e.(type) {
	case *ast.Ident:
		if !local[x.Name] {
			n := short(pkg) + "." + x.Name
			if short(pkg) == "" {
				n = "main." + x.Name
			}
			return n
		}
	case *ast.SelectorExpr:
		if id, ok := x.X.(*ast.Ident); ok && !local[id.Name] {
			if p, ok := imports[id.Name]; ok {
				return short(p) + "." + x.Sel.Name
			}
		}
	}
	return ""
}

func reach(from string) map[string]bool {
	seen := map[string]bool{}
	queue := []string{from}
	for len(queue) > 0 {
		f := queue[0]
		queue = queue[1:]
		if seen[f] || funcs[f] == nil {
			continue
		}
		seen[f] = true
		for c := range funcs[f].calls {
			queue = append(queue, c)
		}
		for c := range funcs { // a literal started inside f belongs to whatever starts f
			if strings.HasPrefix(c, f+".go#") {
				queue = append(queue, c)
			}
		}
	}
	return seen
}

func scopeOf(mainPkg string) map[string]bool {
	seen := map[string]bool{}
	queue := []string{mainPkg}
	for len(queue) > 0 {
		p := queue[0]
		queue = queue[1:]
		if seen[p] {
			continue
		}
		seen[p] = true
		for q := range pkgImports[p] {
			queue = append(queue, q)
		}
	}
	return seen
}

// a write through the variable (an element of a map or a slice it holds, a field of what it points to) changes shared state
// just as replacing the variable does
func isWrite(kind string) bool { return kind == "WRITE" || kind == "write through" }

var raisedCount = 0

func plural(n int, one, many string) string {
	if n == 1 {
		return one
	}
	return many
}

func report() {
	for f, how := range funcsLater {
		if funcs[f] != nil && entries[f] == "" {
			entries[f] = how
		}
	}
	fmt.Println("What code that runs at once can reach. This reads names, not types: a method called through an interface, and a handler")
	fmt.Println("registered on an object, are not followed. RAISED is a place to read. A CLAIM is something the code relies on and nothing")
	fmt.Println("states: say it in a contract, and have it checked. Neither is a proof.")
	fmt.Println()
	fmt.Printf("module %s: %d functions, %d package-level variables, %d program(s)\\n", modPath, len(funcs), count(), len(mains))
	sort.Strings(mains)
	for _, m := range mains { // ONE PROGRAM AT A TIME: two binaries never share a variable, whatever they are both compiled from
		scope := scopeOf(m)
		in := func(f string) bool { return scope[fnPkg[strings.Split(f, ".go#")[0]]] }
		startup := map[string]bool{}
		for f, fi := range funcs {
			if fi.isInit && in(f) {
				for r := range reach(f) {
					startup[r] = true
				}
			}
		}
		names := []string{}
		for e := range entries {
			if in(e) {
				names = append(names, e)
			}
		}
		sort.Strings(names)
		from := map[string][]string{}
		for _, e := range names {
			for r := range reach(e) {
				from[r] = append(from[r], e)
			}
		}
		label := short(m)
		if label == "" {
			label = "(the module root)"
		}
		goCount := 0
		for _, e := range names {
			if strings.HasPrefix(entries[e], "go ") {
				goCount++
			}
		}
		fmt.Printf("\\n=== program %s: %d package(s), %d go statement(s), %d function(s) handed on to be called later\\n", label, len(scope), goCount, len(names)-goCount)
		vars := []string{}
		for v := range accesses {
			vars = append(vars, v)
		}
		sort.Strings(vars)
		var shared, owned, once []string
		for _, v := range vars {
			touching := map[string]bool{}
			var late []access
			writes, concurrentReads, outsideInit := 0, 0, false
			for _, a := range accesses[v] {
				if !in(a.fn) {
					continue
				}
				for _, e := range from[a.fn] {
					touching[e] = true
				}
				if isWrite(a.kind) {
					writes++
					if len(from[a.fn]) > 0 {
						late = append(late, a)
					}
					if !startup[a.fn] {
						outsideInit = true
					}
				} else if len(from[a.fn]) > 0 {
					concurrentReads++
				}
			}
			switch {
			case len(late) > 0 && len(touching) >= 2:
				line := fmt.Sprintf("  %s   written where concurrent code runs, and reachable from %d entries (%s)", v, len(touching), strings.Join(keys(touching), ", "))
				for _, a := range late {
					lock := "no lock taken there"
					if len(funcs[a.fn].locks) > 0 {
						lock = "that function takes " + strings.Join(keys(funcs[a.fn].locks), ", ")
					}
					line += fmt.Sprintf("\\n      written at %s in %s; %s", a.pos, a.fn, lock)
				}
				shared = append(shared, line)
			case len(late) > 0:
				owned = append(owned, fmt.Sprintf("  %-40s written at %s, and everything that touches it is reached from one entry: %s", v, late[0].pos, keys(touching)[0]))
			case writes > 0 && concurrentReads > 0:
				note := "every write is reached from an init function, which runs before main"
				if outsideInit {
					note = "A WRITE IS NOT REACHED FROM AN INIT FUNCTION: that it comes before the first go statement is a convention"
				}
				once = append(once, fmt.Sprintf("  %-40s %d write(s), read in %d concurrent place(s); %s", v, writes, concurrentReads, note))
			}
		}
		section := func(title string, lines []string) {
			fmt.Printf("  %s: %d\\n", title, len(lines))
			for _, l := range lines {
				fmt.Println("  " + l)
			}
		}
		section("RAISED: written while concurrent code runs, and reachable from two or more entries", shared)
		raisedCount += len(shared)
		section("OWNED BY ONE ENTRY (a claim: nothing else may touch it)", owned)
		section("WRITTEN ONCE, THEN READ CONCURRENTLY (a claim: the value, and what it points to, is safe to share)", once)
	}
	// ---- LOCKS. A type that holds a mutex has fields the mutex is there to guard: the ones some method touches with it held.
	// A method that touches such a field and takes no lock is safe only if whoever calls it holds the lock already.
	fmt.Println("\\n=== locks (the whole module)")
	types := []string{}
	for t := range mutexTypes {
		types = append(types, t)
	}
	sort.Strings(types)
	for _, t := range types {
		mu := mutexTypes[t]
		takes := func(m string) bool {
			for l := range funcs[m].locks {
				if strings.HasSuffix(l, "."+mu) || mu == "(embedded)" {
					return true
				}
			}
			return false
		}
		methods := []string{}
		for m, typ := range recvOf {
			if typ == t && funcs[m] != nil {
				methods = append(methods, m)
			}
		}
		sort.Strings(methods)
		guarded := map[string]bool{}
		for _, m := range methods {
			if takes(m) {
				for _, a := range fieldUse[m] {
					if a.field != mu {
						guarded[a.field] = true
					}
				}
			}
		}
		for changed := true; changed; { // and what a locked method reaches through its own unlocked helpers
			changed = false
			for _, m := range methods {
				for _, c := range selfCalls[m] {
					if takes(m) || allGuardedCaller(c, methods, takes) {
						for _, a := range fieldUse[c] {
							if a.field != mu && a.kind == "writes" && !guarded[a.field] {
								guarded[a.field] = true
								changed = true
							}
						}
					}
				}
			}
		}
		fmt.Printf("  %s holds %s, which guards: %s\\n", t, mu, strings.Join(keys(guarded), ", "))
		for _, m := range methods {
			if takes(m) {
				continue
			}
			var touched []string
			seen := map[string]bool{}
			for _, a := range fieldUse[m] {
				if guarded[a.field] && !seen[a.kind+" "+a.field] {
					seen[a.kind+" "+a.field] = true
					touched = append(touched, a.kind+" "+a.field)
				}
			}
			if len(touched) == 0 {
				continue
			}
			var holding, bare []string
			for _, c := range methods {
				for _, called := range selfCalls[c] {
					if called == m {
						if takes(c) {
							holding = append(holding, c)
						} else {
							bare = append(bare, c)
						}
						break
					}
				}
			}
			verdict := fmt.Sprintf("A CLAIM: the caller holds %s. Called from %d method(s) of the type, all of which take it (%s)", mu, len(holding), strings.Join(holding, ", "))
			if len(bare) > 0 {
				verdict = fmt.Sprintf("RAISED: called from %s, which does not take %s", strings.Join(bare, ", "), mu)
			} else if len(holding) == 0 {
				verdict = fmt.Sprintf("RAISED: nothing in the type calls it with %s held, and it takes none itself", mu)
			}
			if strings.HasPrefix(verdict, "RAISED") {
				raisedCount++
			}
			fmt.Printf("      %s takes no lock and %s. %s\\n", m, strings.Join(touched, ", "), verdict)
		}
	}
	fmt.Printf("\\n%d raised.\\n", raisedCount)
	if raisedCount > 0 {
		os.Exit(1)
	}
}

func allGuardedCaller(m string, methods []string, takes func(string) bool) bool {
	n := 0
	for _, c := range methods {
		for _, called := range selfCalls[c] {
			if called == m {
				if !takes(c) {
					return false
				}
				n++
			}
		}
	}
	return n > 0
}

func count() int {
	n := 0
	for _, m := range pkgVars {
		n += len(m)
	}
	return n
}
func keys(m map[string]bool) []string {
	out := []string{}
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
`;
