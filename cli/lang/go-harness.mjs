// The Go side of rdv's process protocol, kept as text because rdv ships as one bundle and writes this file beside the
// program it builds. It is Go source: edit it as Go. cli/lang/go-held.mjs builds it; cli/go-held.test.mts vets and runs it.
export const HARNESS_GO = `// The Go harness for rdv's process protocol (driver api 1). It is copied beside a generated main.go that hands run() one
// function of the project. It reads one call per line (a JSON list of tagged trees, one for each argument) and writes one
// answer per line. Nothing here knows the function: arguments are built, and answers read, from its Go types by reflection.
//
//   {"ok": <tree>}                          it returned
//   {"ok": {"result": <tree>, "post": <tree>}}   it changes an argument (STATE): what it returned and that argument afterwards
//   {"throw": "<message>"}                  it returned a non-nil error, or panicked
//   {"miss": "<why>"}                       it answered a value the tagged form cannot hold (text that is not UTF-8)
//   {"harness": "<why>"}                    this harness could not carry the call in: the fault is the driver's, not the word's
//
// How Go values and tagged trees meet:
//   string <-> text      []byte <-> bytes      bool <-> bool      int, int8..int64 <-> i64      uint, uint8..uint64 <-> u64
//   float32, float64 <-> f64      []T, [N]T <-> list      struct <-> record (exported fields, in order, first letter lowered)
//   map[string]T <-> map      *T <-> T, or none when nil      error (the last result) -> a throw when it is not nil
// A nil slice and an empty slice are the same answer. Two or more results besides the error are a tuple.
package main

import (
	"bufio"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"reflect"
	"sort"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf16"
	"unicode/utf8"
)

type harnessFault string

func (h harnessFault) Error() string { return string(h) }

type missFault string

func (m missFault) Error() string { return string(m) }

var errorType = reflect.TypeOf((*error)(nil)).Elem()

func lowerFirst(s string) string {
	r, n := utf8.DecodeRuneInString(s)
	return string(unicode.ToLower(r)) + s[n:]
}

func tagOf(raw json.RawMessage) (string, map[string]json.RawMessage, error) {
	var node map[string]json.RawMessage
	if err := json.Unmarshal(raw, &node); err != nil || node == nil {
		return "", nil, harnessFault("an argument is not a tagged tree")
	}
	var tag string
	if err := json.Unmarshal(node["t"], &tag); err != nil {
		return "", nil, harnessFault("an argument is not a tagged tree")
	}
	return tag, node, nil
}

func want(tag string, t reflect.Type, tags ...string) error {
	for _, x := range tags {
		if x == tag {
			return nil
		}
	}
	return harnessFault(fmt.Sprintf("a %s value was handed to a Go %s", tag, t))
}

func decode(raw json.RawMessage, t reflect.Type) (reflect.Value, error) {
	tag, node, err := tagOf(raw)
	v := reflect.New(t).Elem()
	if err != nil {
		return v, err
	}
	if tag == "none" {
		switch t.Kind() {
		case reflect.Pointer, reflect.Slice, reflect.Map, reflect.Interface:
			return v, nil
		}
		return v, harnessFault(fmt.Sprintf("none was handed to a Go %s, which cannot be nil", t))
	}
	switch t.Kind() {
	case reflect.Pointer:
		inner, err := decode(raw, t.Elem())
		if err != nil {
			return v, err
		}
		p := reflect.New(t.Elem())
		p.Elem().Set(inner)
		return p, nil
	case reflect.String:
		if err := want(tag, t, "text"); err != nil {
			return v, err
		}
		var s string
		if err := json.Unmarshal(node["v"], &s); err != nil {
			return v, harnessFault("a text value has no text")
		}
		v.SetString(s)
	case reflect.Bool:
		if err := want(tag, t, "bool"); err != nil {
			return v, err
		}
		var b bool
		if err := json.Unmarshal(node["v"], &b); err != nil {
			return v, harnessFault("a bool value has no bool")
		}
		v.SetBool(b)
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		if err := want(tag, t, "i64"); err != nil {
			return v, err
		}
		var s string
		json.Unmarshal(node["v"], &s)
		n, err := strconv.ParseInt(s, 10, 64)
		if err != nil || v.OverflowInt(n) {
			return v, harnessFault(fmt.Sprintf("%s does not fit a Go %s", s, t))
		}
		v.SetInt(n)
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		if err := want(tag, t, "u64", "i64"); err != nil {
			return v, err
		}
		var s string
		json.Unmarshal(node["v"], &s)
		n, err := strconv.ParseUint(s, 10, 64)
		if err != nil || v.OverflowUint(n) {
			return v, harnessFault(fmt.Sprintf("%s does not fit a Go %s", s, t))
		}
		v.SetUint(n)
	case reflect.Float32, reflect.Float64:
		if err := want(tag, t, "f64"); err != nil {
			return v, err
		}
		var bits string
		json.Unmarshal(node["bits"], &bits)
		n, err := strconv.ParseUint(bits, 16, 64)
		if err != nil || len(bits) != 16 {
			return v, harnessFault("an f64 value has no bits")
		}
		v.SetFloat(math.Float64frombits(n))
	case reflect.Slice, reflect.Array:
		if t.Elem().Kind() == reflect.Uint8 && tag == "bytes" {
			var s string
			json.Unmarshal(node["v"], &s)
			b, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(s, "base64:"))
			if err != nil || !strings.HasPrefix(s, "base64:") {
				return v, harnessFault("a bytes value is not base64")
			}
			if t.Kind() == reflect.Array {
				if len(b) != t.Len() {
					return v, harnessFault(fmt.Sprintf("%d bytes were handed to a Go %s", len(b), t))
				}
				reflect.Copy(v, reflect.ValueOf(b))
				return v, nil
			}
			out := reflect.MakeSlice(t, len(b), len(b))
			reflect.Copy(out, reflect.ValueOf(b))
			return out, nil
		}
		if err := want(tag, t, "list", "tuple"); err != nil {
			return v, err
		}
		var items []json.RawMessage
		if err := json.Unmarshal(node["v"], &items); err != nil {
			return v, harnessFault("a list value has no list")
		}
		if t.Kind() == reflect.Array {
			if len(items) != t.Len() {
				return v, harnessFault(fmt.Sprintf("%d items were handed to a Go %s", len(items), t))
			}
		} else {
			v = reflect.MakeSlice(t, len(items), len(items))
		}
		for i, it := range items {
			x, err := decode(it, t.Elem())
			if err != nil {
				return v, err
			}
			v.Index(i).Set(x)
		}
	case reflect.Struct:
		if err := want(tag, t, "record"); err != nil {
			return v, err
		}
		var fields [][]json.RawMessage
		if err := json.Unmarshal(node["v"], &fields); err != nil {
			return v, harnessFault("a record value has no fields")
		}
		for _, f := range fields {
			if len(f) != 2 {
				return v, harnessFault("a record field is not a name and a value")
			}
			var name string
			json.Unmarshal(f[0], &name)
			found := false
			for i := 0; i < t.NumField(); i++ {
				sf := t.Field(i)
				if !sf.IsExported() || (sf.Name != name && lowerFirst(sf.Name) != name) {
					continue
				}
				x, err := decode(f[1], sf.Type)
				if err != nil {
					return v, err
				}
				v.Field(i).Set(x)
				found = true
				break
			}
			if !found {
				return v, harnessFault(fmt.Sprintf("the Go %s has no exported field for %q", t, name))
			}
		}
	case reflect.Map:
		if err := want(tag, t, "map"); err != nil {
			return v, err
		}
		if t.Key().Kind() != reflect.String {
			return v, harnessFault(fmt.Sprintf("a Go %s is not keyed by text", t))
		}
		var entries [][]json.RawMessage
		if err := json.Unmarshal(node["v"], &entries); err != nil {
			return v, harnessFault("a map value has no entries")
		}
		v = reflect.MakeMapWithSize(t, len(entries))
		for _, e := range entries {
			if len(e) != 2 {
				return v, harnessFault("a map entry is not a key and a value")
			}
			k, err := decode(e[0], t.Key())
			if err != nil {
				return v, err
			}
			x, err := decode(e[1], t.Elem())
			if err != nil {
				return v, err
			}
			v.SetMapIndex(k, x)
		}
	default:
		return v, harnessFault(fmt.Sprintf("a Go %s cannot be handed a value by this harness", t))
	}
	return v, nil
}

type tree = map[string]any

func utf16Less(a, b string) bool {
	x, y := utf16.Encode([]rune(a)), utf16.Encode([]rune(b))
	for i := 0; i < len(x) && i < len(y); i++ {
		if x[i] != y[i] {
			return x[i] < y[i]
		}
	}
	return len(x) < len(y)
}

func encode(v reflect.Value) (any, error) {
	if !v.IsValid() {
		return tree{"t": "none"}, nil
	}
	switch v.Kind() {
	case reflect.Pointer, reflect.Interface:
		if v.IsNil() {
			return tree{"t": "none"}, nil
		}
		return encode(v.Elem())
	case reflect.String:
		s := v.String()
		if !utf8.ValidString(s) {
			return nil, missFault("it answered text that is not valid UTF-8")
		}
		return tree{"t": "text", "v": s, "cu": "utf8"}, nil
	case reflect.Bool:
		return tree{"t": "bool", "v": v.Bool()}, nil
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return tree{"t": "i64", "v": strconv.FormatInt(v.Int(), 10)}, nil
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr:
		return tree{"t": "u64", "v": strconv.FormatUint(v.Uint(), 10)}, nil
	case reflect.Float32, reflect.Float64:
		f := v.Float()
		bits := math.Float64bits(f)
		if math.IsNaN(f) {
			bits = 0x7ff8000000000000
		}
		return tree{"t": "f64", "v": strconv.FormatFloat(f, 'g', -1, 64), "bits": fmt.Sprintf("%016x", bits)}, nil
	case reflect.Slice, reflect.Array:
		if v.Type().Elem().Kind() == reflect.Uint8 {
			b := make([]byte, v.Len())
			reflect.Copy(reflect.ValueOf(b), v)
			return tree{"t": "bytes", "v": "base64:" + base64.StdEncoding.EncodeToString(b)}, nil
		}
		items := make([]any, v.Len())
		for i := range items {
			x, err := encode(v.Index(i))
			if err != nil {
				return nil, err
			}
			items[i] = x
		}
		return tree{"t": "list", "v": items}, nil
	case reflect.Struct:
		fields := [][]any{}
		t := v.Type()
		for i := 0; i < t.NumField(); i++ {
			if !t.Field(i).IsExported() {
				continue
			}
			x, err := encode(v.Field(i))
			if err != nil {
				return nil, err
			}
			fields = append(fields, []any{lowerFirst(t.Field(i).Name), x})
		}
		return tree{"t": "record", "v": fields}, nil
	case reflect.Map:
		if v.Type().Key().Kind() != reflect.String {
			return nil, missFault(fmt.Sprintf("it answered a Go %s, and a map here is keyed by text", v.Type()))
		}
		keys := make([]string, 0, v.Len())
		for _, k := range v.MapKeys() {
			keys = append(keys, k.String())
		}
		sort.Slice(keys, func(i, j int) bool { return utf16Less(keys[i], keys[j]) })
		entries := make([][]any, 0, len(keys))
		for _, k := range keys {
			if !utf8.ValidString(k) {
				return nil, missFault("it answered a map key that is not valid UTF-8")
			}
			x, err := encode(v.MapIndex(reflect.ValueOf(k).Convert(v.Type().Key())))
			if err != nil {
				return nil, err
			}
			entries = append(entries, []any{tree{"t": "text", "v": k, "cu": "utf8"}, x})
		}
		return tree{"t": "map", "v": entries}, nil
	}
	return nil, missFault(fmt.Sprintf("it answered a Go %s, which has no tagged form", v.Type()))
}

func answer(fn reflect.Value, line []byte, state int) (out any) {
	defer func() {
		if r := recover(); r != nil {
			out = tree{"throw": fmt.Sprintf("panic: %v", r)}
		}
	}()
	var raws []json.RawMessage
	if err := json.Unmarshal(line, &raws); err != nil {
		return tree{"harness": "the line is not a list of arguments"}
	}
	t := fn.Type()
	if t.IsVariadic() {
		return tree{"harness": "a variadic Go function cannot be called by this harness"}
	}
	if len(raws) != t.NumIn() {
		return tree{"harness": fmt.Sprintf("%d arguments were handed to a Go function that takes %d", len(raws), t.NumIn())}
	}
	args := make([]reflect.Value, len(raws))
	for i, raw := range raws {
		v, err := decode(raw, t.In(i))
		if err != nil {
			return tree{"harness": err.Error()}
		}
		args[i] = v
	}
	results := fn.Call(args)
	if n := len(results); n > 0 && results[n-1].Type().Implements(errorType) {
		if !results[n-1].IsNil() {
			return tree{"throw": results[n-1].Interface().(error).Error()}
		}
		results = results[:n-1]
	}
	var result any = tree{"t": "none"}
	if len(results) == 1 {
		x, err := encode(results[0])
		if err != nil {
			return tree{"miss": err.Error()}
		}
		result = x
	} else if len(results) > 1 {
		items := make([]any, len(results))
		for i, r := range results {
			x, err := encode(r)
			if err != nil {
				return tree{"miss": err.Error()}
			}
			items[i] = x
		}
		result = tree{"t": "tuple", "v": items}
	}
	if state == -2 { // every argument as it was left: the caller looks for what changed
		posts := make([]any, len(args))
		for i, a := range args {
			x, err := encode(a)
			if err != nil {
				return tree{"miss": err.Error()}
			}
			posts[i] = x
		}
		return tree{"ok": tree{"result": result, "posts": posts}}
	}
	if state < 0 {
		return tree{"ok": result}
	}
	post, err := encode(args[state])
	if err != nil {
		return tree{"miss": err.Error()}
	}
	return tree{"ok": tree{"result": result, "post": post}}
}

// run is called by the generated main with the functions of one package, by name; the program's argument says which to call.\n// state is the index of the argument it changes, -1 when it
// changes none, or -2 to answer with every argument as it was left (which is how rdv finds out).
func run(targets map[string]any, state int) {
	if len(os.Args) < 2 || targets[os.Args[1]] == nil {
		fmt.Fprintln(os.Stderr, "this program serves the functions it was built with, and is told which one to call")
		os.Exit(2)
	}
	fn := reflect.ValueOf(targets[os.Args[1]])
	in := bufio.NewReaderSize(os.Stdin, 1<<20)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()
	enc := json.NewEncoder(out)
	enc.SetEscapeHTML(false)
	for {
		line, err := in.ReadBytes('\\n')
		if len(strings.TrimSpace(string(line))) > 0 {
			enc.Encode(answer(fn, line, state))
			out.Flush()
		}
		if err != nil {
			return
		}
	}
}
`;
