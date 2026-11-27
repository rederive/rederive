# The Python harness of the rdv process protocol (driver api 1). It belongs to the judge, not to what is judged.
#
#   harness.py --check <module.py> <function> <sig.json>     load the module and check the function is there and takes the declared arguments
#   harness.py <module.py> <function> <sig.json>             one call per line on stdin (a JSON list of tagged values), one answer per line on stdout
#
# Answers: {"ok": <tagged>}  {"throw": "<message>"}  {"miss": "<why>"}  {"harness": "<why>"}.  Values are the canonical tagged
# trees the recorded answers are stored in (sir-canonical-v1); an f64 crosses as its bit pattern, so NaN, the infinities and -0
# arrive and leave exactly. What the function returns must BE the declared type: True is not 1, 1 is not 1.0, a list is not a tuple.
# Run with -I -S: the standard library only, nothing from site-packages, nothing from the environment. Python 3.8 or later.
import base64, importlib.util, inspect, json, os, struct, sys

QNAN = '7ff8000000000000'


class Miss(Exception):
    pass


class Cannot(Exception):
    pass


def to_native(tv):
    t = tv['t']
    if t == 'none':
        return None
    if t == 'bool' or t == 'text':
        return tv['v']
    if t == 'i64' or t == 'u64':
        return int(tv['v'])
    if t == 'f64':
        return struct.unpack('>d', bytes.fromhex(tv['bits']))[0]
    if t == 'list':
        return [to_native(x) for x in tv['v']]
    if t == 'tuple':
        return tuple(to_native(x) for x in tv['v'])
    if t == 'record':
        return {name: to_native(x) for name, x in tv['v']}
    if t == 'map':
        return {to_native(k): to_native(x) for k, x in tv['v']}
    if t == 'bytes':
        return base64.b64decode(tv['v'][len('base64:'):])
    raise Cannot('a %s value has no Python form' % t)


def kind(v):
    return 'None' if v is None else type(v).__name__


def text_tag(v):
    try:
        v.encode('utf-8')
    except UnicodeEncodeError:
        raise Miss('text holding a lone surrogate')
    return {'t': 'text', 'v': v, 'cu': 'utf8'}


def f64_tag(v):
    bits = QNAN if v != v else struct.pack('>d', v).hex()
    return {'t': 'f64', 'v': repr(v), 'bits': bits}


def json_tag(v, depth):
    if depth > 100:
        raise Miss('a value nested deeper than 100')
    if v is None:
        return {'t': 'none'}
    if type(v) is bool:
        return {'t': 'bool', 'v': v}
    if type(v) is float:
        return f64_tag(v)
    if type(v) is int:
        if float(v) != v or abs(v) > 2 ** 53:
            raise Miss('a whole number a json value cannot hold exactly')
        return f64_tag(float(v))
    if type(v) is str:
        return text_tag(v)
    if type(v) is list:
        return {'t': 'list', 'v': [json_tag(x, depth + 1) for x in v]}
    if type(v) is dict:
        return map_tag(v, lambda x: json_tag(x, depth + 1))
    raise Miss('a %s where a json value is declared' % kind(v))


def map_tag(v, each):
    for k in v:
        if type(k) is not str:
            raise Miss('a map key that is %s, not text' % kind(k))
    keys = sorted(v, key=lambda k: k.encode('utf-16-be', 'surrogatepass'))
    return {'t': 'map', 'v': [[text_tag(k), each(v[k])] for k in keys]}


def to_tagged(v, ty, depth=0):
    if depth > 100:
        raise Miss('a value nested deeper than 100')
    k = ty['k']
    if k == 'union':
        last = None
        for alt in ty['alts']:
            try:
                return to_tagged(v, alt, depth)
            except Miss as e:
                last = e
        raise Miss('a %s, which fits none of the declared alternatives (%s)' % (kind(v), last))
    if k == 'none':
        if v is None:
            return {'t': 'none'}
    elif k == 'bool':
        if type(v) is bool:
            return {'t': 'bool', 'v': v}
    elif k == 'text':
        if type(v) is str:
            return text_tag(v)
    elif k == 'i64' or k == 'u64':
        if type(v) is int:
            lo, hi = (-(2 ** 63), 2 ** 63 - 1) if k == 'i64' else (0, 2 ** 64 - 1)
            if v < lo or v > hi:
                raise Miss('%d, which is outside %s' % (v, k))
            return {'t': k, 'v': str(v)}
    elif k == 'f64':
        if type(v) is float:
            return f64_tag(v)
    elif k == 'list':
        if type(v) is list:
            return {'t': 'list', 'v': [to_tagged(x, ty['item'], depth + 1) for x in v]}
    elif k == 'tuple':
        if type(v) is tuple and len(v) == len(ty['items']):
            return {'t': 'tuple', 'v': [to_tagged(x, it, depth + 1) for x, it in zip(v, ty['items'])]}
    elif k == 'record':
        if type(v) is dict:
            names = [name for name, _ in ty['fields']]
            missing = [n for n in names if n not in v]
            extra = [str(n) for n in v if n not in names]
            if missing:
                raise Miss('a record missing %s' % ', '.join(missing))
            if extra:
                raise Miss('a record with %s, which its type does not declare' % ', '.join(extra))
            return {'t': 'record', 'v': [[name, to_tagged(v[name], ft, depth + 1)] for name, ft in ty['fields']]}
    elif k == 'map':
        if type(v) is dict:
            return map_tag(v, lambda x: to_tagged(x, ty['val'], depth + 1))
    elif k == 'json':
        return json_tag(v, depth)
    elif k == 'bytes':
        if type(v) is bytes:
            return {'t': 'bytes', 'v': 'base64:' + base64.b64encode(v).decode('ascii')}
    else:
        raise Cannot('the declared type %s has no Python form' % k)
    raise Miss('a %s where %s is declared' % (kind(v), k))


def load(path, name):
    spec = importlib.util.spec_from_file_location('rdv_artifact', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    fn = getattr(mod, name, None)
    if not callable(fn):
        raise SystemExit('the module does not define a function named %s' % name)
    return fn


def main():
    argv = sys.argv[1:]
    check = argv[:1] == ['--check']
    path, name, sig_path = argv[1:] if check else argv
    with open(sig_path, encoding='utf-8') as f:
        sig = json.load(f)
    out = os.fdopen(os.dup(1), 'w', encoding='utf-8')
    sys.stdout = sys.stderr          # whatever the word prints is not an answer
    sys.dont_write_bytecode = True
    try:
        fn = load(path, name)
    except SystemExit as e:
        sys.stderr.write('%s\n' % e)
        sys.exit(3)
    except BaseException as e:
        sys.stderr.write('the module does not load: %s: %s\n' % (type(e).__name__, e))
        sys.exit(3)
    if check:
        want = len(sig['args'])
        try:
            inspect.signature(fn).bind(*([None] * want))
        except TypeError:
            sys.stderr.write('%s does not take the %d argument(s) its signature declares\n' % (name, want))
            sys.exit(3)
        return
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            args = [to_native(tv) for tv in json.loads(line)]
        except Exception as e:
            answer = {'harness': 'could not read the call: %s' % e}
        else:
            try:
                got = fn(*args)
            except BaseException as e:
                answer = {'throw': '%s: %s' % (type(e).__name__, e)}
            else:
                try:
                    answer = {'ok': to_tagged(got, sig['result'])}
                except Miss as e:
                    answer = {'miss': 'it returned %s' % e}
                except Cannot as e:
                    answer = {'harness': str(e)}
                except RecursionError:
                    answer = {'miss': 'it returned a value nested too deep to read'}
        out.write(json.dumps(answer, ensure_ascii=True) + '\n')
        out.flush()


main()
