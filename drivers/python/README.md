# The Python driver for rdv

```
rdv driver add ./drivers/python
rdv port <word> --lang python
rdv port <word> --lang python --grade
```

A ported word is one module, `<word>.py`, defining one function of that name, standard library only. `harness.py` loads
and calls it in a separate process (`python -I -S`, Python 3.8 or later; `RDV_PYTHON` picks the interpreter) over rdv's
process protocol. What the function returns must be exactly the declared type: `1` is not `1.0`, `True` is not `1`, a
list is not a tuple, and a record is a dict with exactly its declared keys.

Not carried yet: a word that changes one of its arguments, and `...rest` arguments.
