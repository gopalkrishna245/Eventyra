import "server-only";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { setting } from "./identity";

const sizeLimit = 3 * 1024 * 1024;

export async function normalizeBanner(file: File) {
  if (!file.size || file.size > sizeLimit) throw new Error("Invalid file size");
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20_000_000 });
  const metadata = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || (metadata.pages ?? 1) > 1) {
    throw new Error("Unsupported image format");
  }
  return image.rotate().resize(1600, 1000, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
}

function provider() {
  const cloud = setting("CLOUDINARY_CLOUD_NAME");
  if (!/^[a-z0-9_-]+$/.test(cloud)) throw new Error("Invalid cloud name");
  return { cloud, key: setting("CLOUDINARY_API_KEY"), secret: setting("CLOUDINARY_API_SECRET") };
}

async function changeAsset(action: "upload" | "destroy", publicId: string, file?: Blob) {
  const { cloud, key, secret } = provider();
  const fields = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000), type: "authenticated",
    ...(action === "upload" && { overwrite: "false", asset_folder: "eventora" }), ...(action === "destroy" && { invalidate: "true" }),
  };
  const signature = cloudinary.utils.api_sign_request(fields, secret);
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
  form.set("signature", signature);
  form.set("api_key", key);
  if (file) form.set("file", file, "banner.webp");
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/${action}`, {
    method: "POST", body: form, signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (!response.ok) throw new Error("Image provider request failed");
  const result = await response.json();
  if (action === "upload" ? result.public_id !== publicId : !["ok", "not found"].includes(result.result)) {
    throw new Error("Unexpected image provider response");
  }
}

export async function storeBanner(file: File) {
  const image = await normalizeBanner(file);
  const publicId = "eventora/" + randomUUID();
  try { await changeAsset("upload", publicId, new Blob([new Uint8Array(image.data)], { type: "image/webp" })); }
  catch (error) { await removeBanner(publicId); throw error; }
  return { publicId, width: image.info.width, height: image.info.height };
}

export async function removeBanner(publicId: string) {
  try { await changeAsset("destroy", publicId); }
  catch { console.error("Eventyra banner cleanup failed for asset", publicId); }
}

export function bannerUrl(publicId: string) {
  const { cloud, secret } = provider();
  return cloudinary.url(publicId, {
    cloud_name: cloud, api_secret: secret, secure: true, type: "authenticated", sign_url: true, format: "webp",
  });
}
