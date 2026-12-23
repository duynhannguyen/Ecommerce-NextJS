import { BRAND, SHARE_SIZE, shareImage } from "@/lib/seo/share-image";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: ${SITE.description}`;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return shareImage(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 80,
          background: BRAND.blue,
          color: "#FFFFFF",
          fontFamily: "Be Vietnam Pro",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 80, fontWeight: 700 }}>{SITE.name}</div>
        <div style={{ marginTop: 24, fontSize: 40, color: BRAND.yellow }}>
          {SITE.description}
        </div>
      </div>
    ),
  );
}
