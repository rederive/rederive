# Where the Dart reader inputs come from

In this folder `dartSig.inputs.json`, `dartDeclaration.inputs.json`, `dartClassFields.inputs.json`, `dartEnumValues.inputs.json`,
`dartNoAnnotations.inputs.json` and `dartType.inputs.json`, and beside it `../unused/dartCtorStyle.inputs.json`, hold Dart source text taken from LocalSend 1.16.1
(https://github.com/localsend/localsend, tag v1.16.1), which is licensed under the Apache License 2.0, plus a
few cases written by hand. Only files that import no Flutter, are at most 4,500 characters and are plain ASCII
were taken. The text is used unmodified, as test input for rederive's reading of Dart declarations.
