import { findUnshowableImage } from "@/lib/upload-check";
import { auth } from "@/server/auth";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";

const f = createUploadthing();

type Files = Parameters<typeof findUnshowableImage>[0];

function rejectUnshowable(files: Files) {
  const name = findUnshowableImage(files);
  if (name) throw new UploadThingError(`Unsupported image: ${name}`);
}

async function adminOnly({ files }: { files: Files }) {
  const session = await auth();
  if (session?.user?.role !== "admin") {
    throw new UploadThingError("Unauthorized");
  }
  rejectUnshowable(files);
  return { userId: session.user.id };
}

async function signedIn({ files }: { files: Files }) {
  const session = await auth();
  if (!session?.user?.id) throw new UploadThingError("Unauthorized");
  rejectUnshowable(files);
  return { userId: session.user.id };
}

// FileRouter for your app, can contain multiple FileRoutes
export const ourFileRouter = {
  // Define as many FileRoutes as you like, each with a unique routeSlug
  avatarUploader: f({ image: { maxFileSize: "2MB" } })
    // Set permissions and file types for this FileRoute
    .middleware(signedIn)
    .onUploadComplete(async ({ metadata, file }) => {
      // This code RUNS ON YOUR SERVER after upload
    }),

  variantUploader: f({
    image: { maxFileSize: "4MB", maxFileCount: 10 },
  })
    .middleware(adminOnly)
    .onUploadComplete(async () => {}),

  categoryUploader: f({ image: { maxFileSize: "2MB", maxFileCount: 1 } })
    .middleware(adminOnly)
    .onUploadComplete(async () => {}),

  bannerUploader: f({ image: { maxFileSize: "4MB", maxFileCount: 1 } })
    .middleware(adminOnly)
    .onUploadComplete(async () => {}),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
