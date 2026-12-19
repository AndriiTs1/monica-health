import { ImageResponse } from "next/og";
import { SITE_URL } from "@/lib/constants";

export const alt =
  "Monica Ceruolo — Infermiera indipendente, assistenza a domicilio nel Luganese";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f7f9fa",
          color: "#20282e",
          fontFamily: "Arial, sans-serif",
          padding: "58px 64px",
        }}
      >
        <div
          style={{
            width: "66%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            paddingRight: 44,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
            }}
          >
            <img
              src={`${SITE_URL}/logo_icon_monica.png`}
              alt=""
              width="94"
              height="77"
              style={{
                objectFit: "contain",
                width: 94,
                height: 77,
              }}
            />

            <div
              style={{
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 32,
                  fontWeight: 700,
                  lineHeight: 1.1,
                }}
              >
                Monica Ceruolo
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: 21,
                  color: "#626c72",
                  marginTop: 7,
                }}
              >
                Infermiera indipendente
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 54,
                fontWeight: 700,
                lineHeight: 1.07,
                letterSpacing: "-0.025em",
              }}
            >
              <span>Assistenza infermieristica</span>
              <span>a domicilio</span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 24,
                lineHeight: 1.4,
                color: "#626c72",
                marginTop: 24,
                maxWidth: 650,
              }}
            >
              Cure professionali e personalizzate direttamente a casa.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              borderTop: "1px solid #dde4e7",
              paddingTop: 22,
              fontSize: 21,
              fontWeight: 600,
              color: "#286a9b",
            }}
          >
            Luganese · Ticino
          </div>
        </div>

        <div
          style={{
            width: "34%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          <img
            src={`${SITE_URL}/images/monica.png`}
            alt=""
            width="360"
            height="490"
            style={{
              width: 360,
              height: 490,
              objectFit: "cover",
              objectPosition: "center",
              borderRadius: 28,
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
