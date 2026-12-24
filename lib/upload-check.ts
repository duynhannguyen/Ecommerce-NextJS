/**
 * next/image refuses SVG, so an uploaded SVG shows as a broken picture.
 * Returns the name of the first such file.
 */
export const findUnshowableImage = (
  files: readonly { name: string; type?: string }[],
) =>
  files.find(
    ({ name, type }) =>
      type?.startsWith("image/svg") || /\.svgz?$/i.test(name),
  )?.name;
