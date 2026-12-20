import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const alt = "ER Wait Times Canada: live emergency department waits by hospital";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#12355B",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>
          ER Wait Times <span style={{ color: "#F87171", marginLeft: 12 }}>Canada</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }}>Live emergency room waits, by hospital</div>
          <div style={{ fontSize: 32, marginTop: 28, color: "#CBD5E1" }}>
            Official figures from Canadian health authorities, each labelled with what it measures.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#94A3B8" }}>erwaittimescanada.com · Emergency? Call 911</div>
      </div>
    ),
    size
  );
}
