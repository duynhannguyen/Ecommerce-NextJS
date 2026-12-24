/** Hosts of the images that the shop shows. next.config.mjs uses them too. */
export const IMAGE_HOSTS = [
  "lh3.googleusercontent.com",
  "avatars.githubusercontent.com",
  "res.cloudinary.com",
  "utfs.io",
];

/**
 * next/image fails on a host that the config does not list.
 * @param {string} value
 */
export const isShopImage = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
};
