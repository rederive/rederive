// Why a Go file's functions cannot be held where they are: the file is in package main, which nothing can import. None when they can.
export function goPackageRefusal(source, fileText) {
  const name = fileText.match(/^package[ \t]+(\w+)/m)?.[1];
  return name === 'main' ? `${source} is in package main, which nothing can import. Move the function into a package of its own to hold it` : null;
}
