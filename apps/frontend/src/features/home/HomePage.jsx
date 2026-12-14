import { useCallback, useMemo } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import Catalog from "../../components/Catalog.jsx";
import Faq from "../../components/Faq.jsx";
import Favorites from "../../components/Favorites.jsx";
import Features from "../../components/Features.jsx";
import Hero from "../../components/Hero.jsx";
import Promo from "../../components/Promo.jsx";
import RequestForm from "../../components/RequestForm.jsx";
import Review from "../../components/Review.jsx";
import Stats from "../../components/Stats.jsx";
import useResource from "../../shared/api/useResource.js";

export default function HomePage() {
  const navigate = useNavigate();
  const {
    goToSection, notify, favorites, selectedFeatureIds, setSelectedFeatureIds,
    couponGranted, setCouponGranted, openRules,
  } = useOutletContext();
  const gameResource = useResource("/games");
  const serviceResource = useResource("/services");

  const games = useMemo(() => gameResource.items.map((row) => ({
    id: row.id,
    title: row.title,
    genre: row.genre,
    price: Number(row.price),
    rating: Number(row.rating),
    format: row.match_format,
    hot: Boolean(row.is_hot),
  })), [gameResource.items]);

  const features = useMemo(() => serviceResource.items
    .filter((row) => row.is_active)
    .map((row) => ({
      id: String(row.id),
      icon: row.icon,
      title: row.title,
      text: row.description,
    })), [serviceResource.items]);

  const favoriteKinds = useMemo(() => Object.fromEntries([
    ...serviceResource.items.map(({ title }) => [title, "услуга"]),
    ...games.map(({ title }) => [title, "игра"]),
  ]), [games, serviceResource.items]);

  const selectFeature = useCallback((id) => {
    setSelectedFeatureIds((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );
  }, [setSelectedFeatureIds]);
  const showAbout = useCallback(() => navigate("/about"), [navigate]);
  const explore = useCallback(() => goToSection("catalog"), [goToSection]);
  const goToForm = useCallback(() => goToSection("contacts"), [goToSection]);
  const grantCoupon = useCallback(() => setCouponGranted(true), [setCouponGranted]);

  return (
    <main className="page-enter">
      <Hero
        onShowAbout={showAbout}
        onOpenModal={openRules}
        onExplore={explore}
      />
      <Stats />
      <Features
        features={features}
        selectedIds={selectedFeatureIds}
        favorites={favorites.localTitles}
        onSelect={selectFeature}
        onToggleFavorite={favorites.toggleService}
        loading={serviceResource.loading}
        error={serviceResource.error}
        onRetry={serviceResource.refresh}
      />
      <Catalog
        games={games}
        favorites={favorites}
        loading={gameResource.loading}
        error={gameResource.error}
        onRetry={gameResource.refresh}
      />
      <Favorites
        favorites={favorites.items}
        busy={favorites.busy}
        error={favorites.error}
        onRetry={favorites.retry}
        kinds={favoriteKinds}
        onRemove={favorites.remove}
        onClear={favorites.clear}
      />
      <Promo
        couponGranted={couponGranted}
        onOpenModal={openRules}
        onNotify={notify}
        onGoToForm={goToForm}
      />
      <Review />
      <Faq />
      <RequestForm onRequestSuccess={grantCoupon} onNotify={notify} />
    </main>
  );
}
