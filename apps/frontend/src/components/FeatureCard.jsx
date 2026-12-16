import useReveal from "../hooks/useReveal.js";
import Icon from "./Icon.jsx";

function FeatureCard({
  feature,
  index = 0,
  isFavorite,
  onToggleFavorite,
}) {
  const [revealRef, isVisible] = useReveal();

  const classes = [
    "feature-card",
    "tilt",
    "reveal",
    "reveal--up",
    isVisible ? "is-visible" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={revealRef}
      className={classes}
      style={{ "--reveal-delay": `${index * 120}ms` }}
    >
      <span className="tilt-glare" aria-hidden="true" />
      {feature.icon && (
        <span className="feature-icon" aria-hidden="true">
          <Icon name={feature.icon} size={26} />
        </span>
      )}
      <h3>{feature.title}</h3>
      <p>{feature.text}</p>

      {onToggleFavorite && (
        <button
          type="button"
          className={isFavorite ? "add-fav-btn is-active" : "add-fav-btn"}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(feature.title)}
        >
          <Icon name="heart" size={16} />
          {isFavorite ? "В избранном" : "В избранное"}
        </button>
      )}
    </div>
  );
}

export default FeatureCard;
