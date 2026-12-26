import { Link } from "@tanstack/react-router";
import type { PointerEvent } from "react";

// Browser APIs are read only inside pointer handlers, never during server rendering.
function interactive(e: PointerEvent<HTMLDivElement>) {
  return (
    e.pointerType === "mouse" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
function move(e: PointerEvent<HTMLDivElement>) {
  if (!interactive(e)) return;
  const el = e.currentTarget,
    box = el.getBoundingClientRect();
  el.classList.add("on");
  el.style.setProperty("--mx", `${e.clientX - box.left}px`);
  el.style.setProperty("--my", `${e.clientY - box.top}px`);
  el.style.setProperty("--ry", `${((e.clientX / window.innerWidth - 0.5) * 12).toFixed(2)}deg`);
  el.style.setProperty("--rx", `${((e.clientY / window.innerHeight - 0.5) * -8).toFixed(2)}deg`);
}
function leave(e: PointerEvent<HTMLDivElement>) {
  e.currentTarget.classList.remove("on");
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}
export function LandingPage() {
  return (
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        background: "var(--landing-color-1)",
        color: "var(--landing-color-2)",
        fontFamily: "'Radio Canada Big',system-ui,sans-serif",
      }}
      className="landing"
      onPointerMove={move}
      onPointerLeave={leave}
      data-testid="landing"
    >
      <div aria-hidden="true" className="spot"></div>
      <div
        aria-hidden="true"
        className="orb"
        style={{
          width: "380px",
          height: "380px",
          background: "var(--landing-color-3)",
          top: "80px",
          right: "-80px",
        }}
      ></div>
      <div
        aria-hidden="true"
        className="orb"
        style={{
          width: "300px",
          height: "300px",
          background: "var(--landing-color-4)",
          top: "620px",
          left: "-120px",
          animationDelay: "-5s",
        }}
      ></div>
      <div
        aria-hidden="true"
        className="orb"
        style={{
          width: "340px",
          height: "340px",
          background: "var(--landing-color-3)",
          top: "2100px",
          right: "-100px",
          animationDelay: "-8s",
        }}
      ></div>
      <header
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          display: "flex",
          flexWrap: "wrap",
          gap: "16px",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: "24px",
          paddingBottom: "24px",
        }}
      >
        <span
          style={{
            fontFamily: "'Red Hat Display',sans-serif",
            fontVariantNumeric: "tabular-nums",
            fontSize: "26px",
            fontWeight: "800",
            color: "var(--landing-color-5)",
          }}
        >
          {"SayBill"}
        </span>
        <nav
          aria-label="Main"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "28px",
            alignItems: "center",
            fontSize: "16px",
          }}
        >
          <a href="#ways">{"How you create"}</a>
          <a href="#features">{"Features"}</a>
          <a href="#steps">{"How it works"}</a>
          <Link
            to="/auth"
            style={{
              background: "var(--landing-color-6)",
              color: "var(--landing-color-1)",
              border: "1px solid var(--landing-color-6)",
              display: "inline-flex",
              alignItems: "center",
              minHeight: "48px",
              padding: "0 24px",
              borderRadius: "12px",
              fontWeight: "600",
              fontSize: "16px",
              textDecoration: "none",
            }}
          >
            {"Open SayBill"}
          </Link>
        </nav>
      </header>
      <section
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          display: "flex",
          flexWrap: "wrap",
          gap: "56px",
          alignItems: "center",
          paddingTop: "48px",
          paddingBottom: "88px",
        }}
        className="landing-hero"
      >
        <div
          style={{ flex: "1 1 420px", display: "flex", flexDirection: "column", gap: "24px" }}
          className="landing-flex-panel"
        >
          <p
            style={{
              margin: "0",
              fontSize: "16px",
              fontWeight: "600",
              color: "var(--landing-color-5)",
            }}
          >
            {"Quotes and invoices for small businesses in the UAE"}
          </p>
          <h1
            aria-label="Say it. Bill it."
            style={{
              margin: "0",
              fontFamily: "'Red Hat Display',sans-serif",
              fontVariantNumeric: "tabular-nums",
              fontSize: "92px",
              lineHeight: "1.02",
              fontWeight: "800",
              letterSpacing: "-0.02em",
            }}
            className="landing-title"
          >
            <span className="melt" aria-hidden="true" style={{ display: "block" }}>
              <span className="bit" style={{}}>
                {"S"}
              </span>
              <span className="bit" style={{}}>
                {"a"}
              </span>
              <span className="bit" style={{}}>
                {"y"}
              </span>
              <span className="bit">{" "}</span>
              <span className="bit" style={{}}>
                {"i"}
              </span>
              <span className="bit" style={{}}>
                {"t"}
              </span>
              <span className="bit" style={{}}>
                {"."}
              </span>
            </span>
            <span className="melt" aria-hidden="true" style={{ display: "block" }}>
              <span className="bit" style={{}}>
                <span className="shine">{"Bill it."}</span>
              </span>
            </span>
          </h1>
          <p
            style={{
              margin: "0",
              fontSize: "20px",
              lineHeight: "1.55",
              color: "var(--landing-color-7)",
              maxWidth: "480px",
            }}
          >
            {
              "Speak the job in your own language and get an invoice in English. Check it, then send it."
            }
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <Link
              to="/auth"
              style={{
                background: "var(--landing-color-6)",
                color: "var(--landing-color-1)",
                border: "1px solid var(--landing-color-6)",
                display: "inline-flex",
                alignItems: "center",
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "12px",
                fontWeight: "600",
                fontSize: "16px",
                textDecoration: "none",
              }}
            >
              {"Start your first invoice"}
            </Link>
            <a
              href="#steps"
              style={{
                background: "transparent",
                color: "var(--landing-color-2)",
                border: "1px solid var(--landing-color-8)",
                display: "inline-flex",
                alignItems: "center",
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "12px",
                fontWeight: "600",
                fontSize: "16px",
                textDecoration: "none",
              }}
            >
              {"See how it works"}
            </a>
          </div>
          <p style={{ margin: "0", fontSize: "14px", color: "var(--landing-color-7)" }}>
            {"Sign in with Google or email."}
          </p>
          <ul
            aria-label="Spoken languages"
            style={{
              listStyle: "none",
              margin: "0",
              padding: "0",
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <li
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "999px",
                padding: "6px 14px",
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              {"English"}
            </li>
            <li
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "999px",
                padding: "6px 14px",
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              {"العربية"}
            </li>
            <li
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "999px",
                padding: "6px 14px",
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              {"اردو"}
            </li>
            <li
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "999px",
                padding: "6px 14px",
                fontSize: "14px",
                fontWeight: "600",
              }}
            >
              {"हिन्दी"}
            </li>
          </ul>
        </div>
        <div
          className="tilt landing-flex-panel"
          style={{ flex: "1 1 480px", display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <div
            aria-hidden="true"
            className="wave"
            style={{
              display: "flex",
              gap: "4px",
              alignItems: "center",
              height: "36px",
              paddingLeft: "8px",
            }}
          >
            <span
              style={{
                width: "4px",
                height: "8px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "16px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "26px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "14px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "30px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "20px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "10px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "24px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "32px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "18px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "12px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "22px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
            <span
              style={{
                width: "4px",
                height: "8px",
                borderRadius: "2px",
                background: "var(--landing-color-11)",
              }}
            ></span>
          </div>
          <div
            className="float"
            style={{
              background: "var(--landing-color-3)",
              color: "var(--landing-color-12)",
              borderRadius: "16px",
              padding: "18px 22px",
              display: "flex",
              gap: "16px",
              alignItems: "center",
            }}
          >
            <svg
              aria-hidden="true"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <rect x="9" y="3" width="6" height="12" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            <span style={{ fontSize: "17px", lineHeight: "1.45" }}>
              {"“Two AC units serviced for 700, gas refill 250, add VAT.”"}
            </span>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "28px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 24px 60px var(--landing-color-13)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "24px",
                  fontWeight: "700",
                }}
              >
                {"Tax Invoice"}
              </span>
              <span
                style={{
                  background: "var(--landing-color-14)",
                  color: "var(--landing-color-6)",
                  borderRadius: "999px",
                  padding: "4px 12px",
                  fontSize: "13px",
                  fontWeight: "600",
                }}
              >
                {"Sample draft"}
              </span>
            </div>
            <p style={{ margin: "0", fontSize: "14px", color: "var(--landing-color-7)" }}>
              {"Your business name and TRN · Bill to: your client"}
            </p>
            <div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0,1fr) 70px 100px",
                  gap: "12px",
                  padding: "12px 0",
                  borderBottom: "1px solid var(--landing-color-10)",
                  fontSize: "15px",
                }}
              >
                <span>{"AC service, 2 units"}</span>
                <span style={{ color: "var(--landing-color-7)" }}>{"5%"}</span>
                <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {"700.00"}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0,1fr) 70px 100px",
                  gap: "12px",
                  padding: "12px 0",
                  borderBottom: "1px solid var(--landing-color-10)",
                  fontSize: "15px",
                }}
              >
                <span>{"Gas refill"}</span>
                <span style={{ color: "var(--landing-color-7)" }}>{"5%"}</span>
                <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {"250.00"}
                </span>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "15px",
                color: "var(--landing-color-7)",
              }}
            >
              <span>{"Subtotal"}</span>
              <span>{"AED 950.00"}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "15px",
                color: "var(--landing-color-7)",
              }}
            >
              <span>{"VAT 5%"}</span>
              <span>{"AED 47.50"}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "28px",
                fontWeight: "700",
              }}
            >
              <span>{"Total"}</span>
              <span>{"AED 997.50"}</span>
            </div>
            <p style={{ margin: "0", fontSize: "14px", color: "var(--landing-color-7)" }}>
              {"Every line stays editable before you save."}
            </p>
          </div>
        </div>
      </section>
      <div aria-hidden="true" className="ticker">
        <div className="track">
          <span>{"Speak it"}</span>
          <span>{"✦"}</span>
          <span>{"Type it"}</span>
          <span>{"✦"}</span>
          <span>{"Snap it"}</span>
          <span>{"✦"}</span>
          <span>{"Quote it"}</span>
          <span>{"✦"}</span>
          <span>{"Bill it"}</span>
          <span>{"✦"}</span>
          <span>{"Get paid"}</span>
          <span>{"✦"}</span>
          <span>{"Speak it"}</span>
          <span>{"✦"}</span>
          <span>{"Type it"}</span>
          <span>{"✦"}</span>
          <span>{"Snap it"}</span>
          <span>{"✦"}</span>
          <span>{"Quote it"}</span>
          <span>{"✦"}</span>
          <span>{"Bill it"}</span>
          <span>{"✦"}</span>
          <span>{"Get paid"}</span>
          <span>{"✦"}</span>
          <span>{"Speak it"}</span>
          <span>{"✦"}</span>
          <span>{"Type it"}</span>
          <span>{"✦"}</span>
          <span>{"Snap it"}</span>
          <span>{"✦"}</span>
          <span>{"Quote it"}</span>
          <span>{"✦"}</span>
          <span>{"Bill it"}</span>
          <span>{"✦"}</span>
          <span>{"Get paid"}</span>
          <span>{"✦"}</span>
          <span>{"Speak it"}</span>
          <span>{"✦"}</span>
          <span>{"Type it"}</span>
          <span>{"✦"}</span>
          <span>{"Snap it"}</span>
          <span>{"✦"}</span>
          <span>{"Quote it"}</span>
          <span>{"✦"}</span>
          <span>{"Bill it"}</span>
          <span>{"✦"}</span>
          <span>{"Get paid"}</span>
          <span>{"✦"}</span>
        </div>
      </div>
      <section style={{ background: "var(--landing-color-3)", color: "var(--landing-color-12)" }}>
        <div
          style={{
            maxWidth: "1120px",
            margin: "0 auto",
            padding: "0 32px",
            boxSizing: "border-box",
            paddingTop: "64px",
            paddingBottom: "64px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
            gap: "32px",
          }}
        >
          <div
            className="melt"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "3px solid var(--landing-color-6)",
              paddingTop: "18px",
            }}
          >
            <p
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "26px",
                fontWeight: "700",
                lineHeight: "1.25",
              }}
            >
              <span className="bit" style={{}}>
                {"Still"}
              </span>{" "}<span className="bit" style={{}}>
                {"writing"}
              </span>{" "}<span className="bit" style={{}}>
                {"the"}
              </span>{" "}<span className="bit" style={{}}>
                {"invoice"}
              </span>{" "}<span className="bit" style={{}}>
                {"at"}
              </span>{" "}<span className="bit" style={{}}>
                {"10"}
              </span>{" "}<span className="bit" style={{}}>
                {"pm?"}
              </span>
            </p>
            <p
              style={{
                margin: "0",
                fontSize: "16px",
                lineHeight: "1.55",
                color: "var(--landing-color-15)",
              }}
            >
              {"Say what you did while you pack up, and check the draft on the spot."}
            </p>
          </div>
          <div
            className="melt"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "3px solid var(--landing-color-6)",
              paddingTop: "18px",
            }}
          >
            <p
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "26px",
                fontWeight: "700",
                lineHeight: "1.25",
              }}
            >
              <span className="bit" style={{}}>
                {"Job"}
              </span>{" "}<span className="bit" style={{}}>
                {"notes"}
              </span>{" "}<span className="bit" style={{}}>
                {"on"}
              </span>{" "}<span className="bit" style={{}}>
                {"a"}
              </span>{" "}<span className="bit" style={{}}>
                {"scrap"}
              </span>{" "}<span className="bit" style={{}}>
                {"of"}
              </span>{" "}<span className="bit" style={{}}>
                {"paper?"}
              </span>
            </p>
            <p
              style={{
                margin: "0",
                fontSize: "16px",
                lineHeight: "1.55",
                color: "var(--landing-color-15)",
              }}
            >
              {"Photograph the note and start from a draft, with no retyping from scratch."}
            </p>
          </div>
          <div
            className="melt"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "3px solid var(--landing-color-6)",
              paddingTop: "18px",
            }}
          >
            <p
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "26px",
                fontWeight: "700",
                lineHeight: "1.25",
              }}
            >
              <span className="bit" style={{}}>
                {"Who"}
              </span>{" "}<span className="bit" style={{}}>
                {"still"}
              </span>{" "}<span className="bit" style={{}}>
                {"owes"}
              </span>{" "}<span className="bit" style={{}}>
                {"you?"}
              </span>
            </p>
            <p
              style={{
                margin: "0",
                fontSize: "16px",
                lineHeight: "1.55",
                color: "var(--landing-color-15)",
              }}
            >
              {"Each invoice shows what has been paid and what is left."}
            </p>
          </div>
        </div>
      </section>
      <section
        id="ways"
        style={{
          background: "var(--landing-color-16)",
          borderTop: "1px solid var(--landing-color-10)",
          borderBottom: "1px solid var(--landing-color-10)",
        }}
      >
        <div
          style={{
            maxWidth: "1120px",
            margin: "0 auto",
            padding: "0 32px",
            boxSizing: "border-box",
            paddingTop: "80px",
            paddingBottom: "80px",
            display: "flex",
            flexDirection: "column",
            gap: "40px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}>
            <h2
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "48px",
                lineHeight: "1.1",
              }}
            >
              {"Three ways to start"}
            </h2>
            <p
              style={{
                margin: "0",
                fontSize: "18px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Use whichever is quickest on the day. Each one gives you a draft to check."}
            </p>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
              gap: "20px",
            }}
          >
            <div
              className="lift"
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "16px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "var(--landing-color-17)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#7EA2FF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </span>
              <h3
                style={{
                  margin: "0",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                }}
              >
                {"Speak"}
              </h3>
              <p
                style={{
                  margin: "0",
                  fontSize: "16px",
                  lineHeight: "1.55",
                  color: "var(--landing-color-7)",
                }}
              >
                {
                  "Describe the job in English, Arabic, Urdu or Hindi. The invoice comes out in English."
                }
              </p>
            </div>
            <div
              className="lift"
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "16px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "var(--landing-color-17)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#7EA2FF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M7 10h0M11 10h0M15 10h0M8 14h8" />
                </svg>
              </span>
              <h3
                style={{
                  margin: "0",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                }}
              >
                {"Type"}
              </h3>
              <p
                style={{
                  margin: "0",
                  fontSize: "16px",
                  lineHeight: "1.55",
                  color: "var(--landing-color-7)",
                }}
              >
                {"Write a line or two the way you would message a colleague."}
              </p>
            </div>
            <div
              className="lift"
              style={{
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "16px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "var(--landing-color-17)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#7EA2FF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              </span>
              <h3
                style={{
                  margin: "0",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                }}
              >
                {"Photo"}
              </h3>
              <p
                style={{
                  margin: "0",
                  fontSize: "16px",
                  lineHeight: "1.55",
                  color: "var(--landing-color-7)",
                }}
              >
                {"Take a picture of a handwritten job note and turn it into a draft."}
              </p>
            </div>
          </div>
        </div>
      </section>
      <section
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          paddingTop: "88px",
          display: "flex",
          flexDirection: "column",
          gap: "40px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}>
          <h2
            style={{
              margin: "0",
              fontFamily: "'Red Hat Display',sans-serif",
              fontVariantNumeric: "tabular-nums",
              fontSize: "48px",
              lineHeight: "1.1",
            }}
          >
            {"One job, followed to the last dirham"}
          </h2>
          <p
            style={{
              margin: "0",
              fontSize: "18px",
              lineHeight: "1.55",
              color: "var(--landing-color-7)",
            }}
          >
            {"See where each piece of work stands."}
          </p>
        </div>
        <ol
          style={{
            listStyle: "none",
            margin: "0",
            padding: "0",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,190px),1fr))",
            gap: "16px",
          }}
        >
          <li
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              className="pulse"
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "var(--landing-color-17)",
                color: "var(--landing-color-5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontWeight: "700",
                fontSize: "18px",
              }}
            >
              {"1"}
            </span>
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
                fontWeight: "700",
              }}
            >
              {"Quote"}
            </span>
            <span style={{ fontSize: "14px", lineHeight: "1.5", color: "var(--landing-color-7)" }}>
              {"Send the price before the work starts."}
            </span>
          </li>
          <li
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              className="pulse"
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "var(--landing-color-17)",
                color: "var(--landing-color-5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontWeight: "700",
                fontSize: "18px",
              }}
            >
              {"2"}
            </span>
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
                fontWeight: "700",
              }}
            >
              {"Approved"}
            </span>
            <span style={{ fontSize: "14px", lineHeight: "1.5", color: "var(--landing-color-7)" }}>
              {"Your client says yes on the link."}
            </span>
          </li>
          <li
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              className="pulse"
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "var(--landing-color-17)",
                color: "var(--landing-color-5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontWeight: "700",
                fontSize: "18px",
              }}
            >
              {"3"}
            </span>
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
                fontWeight: "700",
              }}
            >
              {"Invoice"}
            </span>
            <span style={{ fontSize: "14px", lineHeight: "1.5", color: "var(--landing-color-7)" }}>
              {"The quote becomes a draft invoice."}
            </span>
          </li>
          <li
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              className="pulse"
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "var(--landing-color-14)",
                color: "var(--landing-color-6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontWeight: "700",
                fontSize: "18px",
              }}
            >
              {"4"}
            </span>
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
                fontWeight: "700",
              }}
            >
              {"Part paid"}
            </span>
            <span style={{ fontSize: "14px", lineHeight: "1.5", color: "var(--landing-color-7)" }}>
              {"Record the money as it arrives."}
            </span>
          </li>
          <li
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <span
              className="pulse"
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "var(--landing-color-18)",
                color: "var(--landing-color-19)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontWeight: "700",
                fontSize: "18px",
              }}
            >
              {"5"}
            </span>
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
                fontWeight: "700",
              }}
            >
              {"Paid"}
            </span>
            <span style={{ fontSize: "14px", lineHeight: "1.5", color: "var(--landing-color-7)" }}>
              {"Nothing left to chase."}
            </span>
          </li>
        </ol>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,420px),1fr))",
            gap: "20px",
          }}
        >
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "28px",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3
                style={{
                  margin: "0",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                }}
              >
                {"Payment on one invoice"}
              </h3>
              <span
                style={{
                  background: "var(--landing-color-14)",
                  color: "var(--landing-color-6)",
                  borderRadius: "999px",
                  padding: "4px 12px",
                  fontSize: "13px",
                  fontWeight: "600",
                }}
              >
                {"Sample"}
              </span>
            </div>
            <p
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "40px",
                fontWeight: "700",
              }}
            >
              {"AED 497.50 "}
              <span
                style={{ fontSize: "16px", fontWeight: "600", color: "var(--landing-color-7)" }}
              >
                {"still due"}
              </span>
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                <span>{"Received"}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{"AED 500.00 of 997.50"}</span>
              </div>
              <div
                style={{
                  height: "12px",
                  borderRadius: "999px",
                  background: "var(--landing-color-10)",
                }}
              >
                <div
                  className="grow"
                  style={{
                    height: "12px",
                    width: "50%",
                    borderRadius: "999px",
                    background: "var(--landing-color-3)",
                  }}
                ></div>
              </div>
            </div>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "28px",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3
                style={{
                  margin: "0",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                }}
              >
                {"Statement for one client"}
              </h3>
              <span
                style={{
                  background: "var(--landing-color-14)",
                  color: "var(--landing-color-6)",
                  borderRadius: "999px",
                  padding: "4px 12px",
                  fontSize: "13px",
                  fontWeight: "600",
                }}
              >
                {"Sample"}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                <span>{"INV-001, paid"}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{"AED 1,260.00"}</span>
              </div>
              <div
                style={{
                  height: "12px",
                  borderRadius: "999px",
                  background: "var(--landing-color-10)",
                }}
              >
                <div
                  className="grow"
                  style={{
                    height: "12px",
                    width: "100%",
                    borderRadius: "999px",
                    background: "var(--landing-color-20)",
                  }}
                ></div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                <span>{"INV-002, part paid"}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{"AED 997.50"}</span>
              </div>
              <div
                style={{
                  height: "12px",
                  borderRadius: "999px",
                  background: "var(--landing-color-10)",
                }}
              >
                <div
                  className="grow"
                  style={{
                    height: "12px",
                    width: "50%",
                    borderRadius: "999px",
                    background: "var(--landing-color-3)",
                  }}
                ></div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                <span>{"INV-003, not yet paid"}</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>{"AED 420.00"}</span>
              </div>
              <div
                style={{
                  height: "12px",
                  borderRadius: "999px",
                  background: "var(--landing-color-10)",
                }}
              >
                <div
                  className="grow"
                  style={{
                    height: "12px",
                    width: "0%",
                    borderRadius: "999px",
                    background: "var(--landing-color-3)",
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section
        style={{
          background: "var(--landing-color-16)",
          borderTop: "1px solid var(--landing-color-10)",
          borderBottom: "1px solid var(--landing-color-10)",
        }}
      >
        <div
          style={{
            maxWidth: "1120px",
            margin: "0 auto",
            padding: "0 32px",
            boxSizing: "border-box",
            paddingTop: "80px",
            paddingBottom: "80px",
            display: "flex",
            flexDirection: "column",
            gap: "40px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}>
            <h2
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "48px",
                lineHeight: "1.1",
              }}
            >
              {"From scribble to invoice"}
            </h2>
            <p
              style={{
                margin: "0",
                fontSize: "18px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Photograph the note, then correct anything before you save."}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center" }}>
            <div
              style={{
                flex: "1 1 360px",
                background: "var(--landing-color-21)",
                color: "var(--landing-color-22)",
                borderRadius: "8px",
                padding: "28px",
                transform: "rotate(-2deg)",
                boxShadow: "0 12px 30px var(--landing-color-13)",
              }}
              className="landing-flex-panel"
            >
              <p
                style={{
                  margin: "0",
                  padding: "8px 0",
                  borderBottom: "1px dashed var(--landing-color-23)",
                  fontSize: "18px",
                }}
              >
                {"villa 12 - kitchen sink"}
              </p>
              <p
                style={{
                  margin: "0",
                  padding: "8px 0",
                  borderBottom: "1px dashed var(--landing-color-23)",
                  fontSize: "18px",
                }}
              >
                {"new mixer tap 180"}
              </p>
              <p
                style={{
                  margin: "0",
                  padding: "8px 0",
                  borderBottom: "1px dashed var(--landing-color-23)",
                  fontSize: "18px",
                }}
              >
                {"labour 2 hrs 200"}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="nudge"
              style={{ fontSize: "40px", color: "var(--landing-color-5)" }}
            >
              {"→"}
            </span>
            <div
              style={{
                flex: "1 1 420px",
                background: "var(--landing-color-9)",
                border: "1px solid var(--landing-color-10)",
                borderRadius: "16px",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
              className="landing-flex-panel"
            >
              <span
                style={{
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "22px",
                  fontWeight: "700",
                }}
              >
                {"Draft invoice (sample)"}
              </span>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderBottom: "1px solid var(--landing-color-10)",
                  paddingBottom: "10px",
                }}
              >
                <span>{"Kitchen mixer tap"}</span>
                <span>{"AED 180.00"}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderBottom: "1px solid var(--landing-color-10)",
                  paddingBottom: "10px",
                }}
              >
                <span>{"Labour, 2 hours"}</span>
                <span>{"AED 200.00"}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: "'Red Hat Display',sans-serif",
                  fontVariantNumeric: "tabular-nums",
                  fontSize: "24px",
                  fontWeight: "700",
                }}
              >
                <span>{"Total before VAT"}</span>
                <span>{"AED 380.00"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section
        id="features"
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          paddingTop: "88px",
          paddingBottom: "88px",
          display: "flex",
          flexDirection: "column",
          gap: "40px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}>
          <h2
            style={{
              margin: "0",
              fontFamily: "'Red Hat Display',sans-serif",
              fontVariantNumeric: "tabular-nums",
              fontSize: "48px",
              lineHeight: "1.1",
            }}
          >
            {"From quote to payment"}
          </h2>
          <p
            style={{
              margin: "0",
              fontSize: "18px",
              lineHeight: "1.55",
              color: "var(--landing-color-7)",
            }}
          >
            {"The paperwork after the job stays in one place."}
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
            gap: "20px",
          }}
        >
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"VAT on each line"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Choose 5%, zero rated, exempt or out of scope. Without a TRN, no VAT is charged."}
            </p>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"Tax Invoice or Invoice"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {
                "The title follows what is on the document, so a VAT-free job is not labelled a Tax Invoice."
              }
            </p>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"Quote approval"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Your client approves the quote and it becomes a draft invoice."}
            </p>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"Part payments"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {
                "Record what you received and see what is still due. Send a reminder when it is late."
              }
            </p>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"Statement of account"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"See one client’s invoices and payments together, and download it as a PDF."}
            </p>
          </div>
          <div
            className="lift"
            style={{
              background: "var(--landing-color-9)",
              border: "1px solid var(--landing-color-10)",
              borderRadius: "16px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "19px",
              }}
            >
              {"Credit notes"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Correct an issued invoice with a credit note, so the original stays on record."}
            </p>
          </div>
        </div>
      </section>
      <section
        id="steps"
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          paddingBottom: "88px",
          display: "flex",
          flexDirection: "column",
          gap: "40px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}>
          <h2
            style={{
              margin: "0",
              fontFamily: "'Red Hat Display',sans-serif",
              fontVariantNumeric: "tabular-nums",
              fontSize: "48px",
              lineHeight: "1.1",
            }}
          >
            {"How it works"}
          </h2>
          <p
            style={{
              margin: "0",
              fontSize: "18px",
              lineHeight: "1.55",
              color: "var(--landing-color-7)",
            }}
          >
            {"From a finished job to a sent invoice."}
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
            gap: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "2px solid var(--landing-color-6)",
              paddingTop: "20px",
            }}
          >
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "32px",
                fontWeight: "700",
                color: "var(--landing-color-5)",
              }}
            >
              {"1"}
            </span>
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "20px",
              }}
            >
              {"Add your business"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Enter your business details once, with your TRN if you are VAT registered."}
            </p>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "2px solid var(--landing-color-6)",
              paddingTop: "20px",
            }}
          >
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "32px",
                fontWeight: "700",
                color: "var(--landing-color-5)",
              }}
            >
              {"2"}
            </span>
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "20px",
              }}
            >
              {"Describe the job"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Speak, type or take a photo, then check the lines and amounts."}
            </p>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              borderTop: "2px solid var(--landing-color-6)",
              paddingTop: "20px",
            }}
          >
            <span
              style={{
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "32px",
                fontWeight: "700",
                color: "var(--landing-color-5)",
              }}
            >
              {"3"}
            </span>
            <h3
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "20px",
              }}
            >
              {"Send it"}
            </h3>
            <p
              style={{
                margin: "0",
                fontSize: "15px",
                lineHeight: "1.55",
                color: "var(--landing-color-7)",
              }}
            >
              {"Download the PDF, email a link or copy the link into your chat."}
            </p>
          </div>
        </div>
      </section>
      <section
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          paddingBottom: "64px",
        }}
      >
        <div
          style={{
            background: "var(--landing-color-3)",
            color: "var(--landing-color-12)",
            borderRadius: "24px",
            padding: "56px",
            display: "flex",
            flexWrap: "wrap",
            gap: "24px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <h2
              style={{
                margin: "0",
                fontFamily: "'Red Hat Display',sans-serif",
                fontVariantNumeric: "tabular-nums",
                fontSize: "36px",
              }}
            >
              {"The job is done. Send the bill."}
            </h2>
            <p style={{ margin: "0", fontSize: "17px" }}>
              {"Questions? The Help page has answers and our contact options."}
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <Link
              to="/auth"
              style={{
                background: "var(--landing-color-6)",
                color: "var(--landing-color-1)",
                border: "1px solid var(--landing-color-6)",
                display: "inline-flex",
                alignItems: "center",
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "12px",
                fontWeight: "600",
                fontSize: "16px",
                textDecoration: "none",
              }}
            >
              {"Open SayBill"}
            </Link>
            <Link
              to="/help"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "48px",
                padding: "0 24px",
                borderRadius: "12px",
                border: "1px solid var(--landing-color-12)",
                color: "var(--landing-color-12)",
                fontWeight: "600",
                textDecoration: "none",
              }}
            >
              {"Visit Help"}
            </Link>
          </div>
        </div>
      </section>
      <footer
        style={{
          maxWidth: "1120px",
          margin: "0 auto",
          padding: "0 32px",
          boxSizing: "border-box",
          paddingBottom: "40px",
          fontSize: "14px",
          lineHeight: "1.6",
          color: "var(--landing-color-7)",
        }}
      >
        {
          "Figures shown are samples. SayBill is not an approved e-invoicing system. Check your VAT treatment with your accountant."
        }
      </footer>
    </div>
  );
}
