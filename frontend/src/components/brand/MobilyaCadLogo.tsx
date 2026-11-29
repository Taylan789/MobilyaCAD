import "./MobilyaCadLogo.css";

type MobilyaCadLogoProps = {
  className?: string;
  tone?: "light" | "inverse";
  descriptor?: string;
};

export function MobilyaCadLogo({
  className = "",
  tone = "light",
  descriptor = "STUDIO",
}: MobilyaCadLogoProps) {
  const classes = ["mc-brand", `mc-brand--${tone}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      role="img"
      aria-label="MobilyaCAD — mobilya tasarım stüdyosu"
    >
      <span className="mc-brand__mark" aria-hidden="true">
        <svg
          className="mc-brand__mark-art"
          viewBox="0 0 64 64"
          fill="none"
          focusable="false"
        >
          <rect
            className="mc-brand-mark__backplate"
            x="2"
            y="2"
            width="60"
            height="60"
            rx="12"
          />
          <path
            className="mc-brand-mark__carcass"
            d="M15 47V18L32 31L49 18V47"
            fill="none"
          />
          <path
            className="mc-brand-mark__top"
            d="M15 18L32 9L49 18M32 9V31"
            fill="none"
          />
          <path
            className="mc-brand-mark__interior"
            d="M22 28V40L32 47L42 40V28"
            fill="none"
          />
          <path
            className="mc-brand-mark__shelf"
            d="M22 35.5L32 42L42 35.5"
            fill="none"
          />
          <path
            className="mc-brand-mark__dimension-ticks"
            d="M11 31H15M49 31H53"
            fill="none"
          />
          <path
            className="mc-brand-mark__dimension-vertical"
            d="M8 18V47M6 18H10M6 47H10"
            fill="none"
          />
          <path
            className="mc-brand-mark__dimension-base"
            d="M15 56H49M15 54V58M49 54V58"
            fill="none"
          />
          <circle className="mc-brand-mark__joint" cx="32" cy="35.5" r="1.6" />
        </svg>
      </span>
      <span className="mc-brand__copy">
        <strong>
          MOBİLYA<span>CAD</span>
        </strong>
        {descriptor && <small>{descriptor}</small>}
      </span>
    </div>
  );
}
