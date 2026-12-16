import { useCallback, useState } from "react";
import { Outlet } from "react-router-dom";
import Background from "../components/Background.jsx";
import Confetti from "../components/Confetti.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import Modal from "../components/Modal.jsx";
import ScrollUI from "../components/ScrollUI.jsx";
import Toasts from "../components/Toasts.jsx";
import AccountMenu from "../features/auth/AccountMenu.jsx";
import { useAuth } from "../features/auth/AuthProvider.jsx";
import AssistantChat from "../features/chat/AssistantChat.jsx";
import useFavorites from "../features/home/useFavorites.js";
import usePartyMode from "./usePartyMode.js";
import useSiteNavigation from "./useSiteNavigation.js";
import useToasts from "./useToasts.js";

export default function AppLayout() {
  const { user, ready } = useAuth();
  const navigation = useSiteNavigation(Boolean(user));
  const { toasts, notify, dismiss } = useToasts();
  const favorites = useFavorites(notify);
  const party = usePartyMode(notify);
  const [selectedFeatureIds, setSelectedFeatureIds] = useState([]);
  const [couponGranted, setCouponGranted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openRules = useCallback(() => setIsModalOpen(true), []);
  const closeRules = useCallback(() => setIsModalOpen(false), []);
  const goToFavorites = useCallback(() => navigation.goToSection("favorites"), [navigation.goToSection]);

  return (
    <>
      <Background />
      <ScrollUI />
      <Header
        account={<AccountMenu />}
        title="GameZone"
        navItems={navigation.items}
        activeItem={navigation.activeItem}
        favoritesCount={favorites.items.length}
        onFavoritesClick={goToFavorites}
      />

      <div className="app-main">
        <Outlet context={{
          goToSection: navigation.goToSection, notify, favorites,
          selectedFeatureIds, setSelectedFeatureIds, couponGranted, setCouponGranted, openRules,
        }} />
      </div>

      <Footer onSecret={party.toggle} />
      {ready && (
        <AssistantChat
          key={user?.id ?? "guest"}
          storageKey={user ? `gamezone-chat:user:${user.id}` : "gamezone-chat:guest"}
        />
      )}
      <Toasts toasts={toasts} onDismiss={dismiss} />
      {party.burst > 0 && (
        <div className="confetti-screen" aria-hidden="true">
          <Confetti key={party.burst} count={140} />
        </div>
      )}
      <Modal isOpen={isModalOpen} title="Правила акции" onClose={closeRules}>
        <p>Оставьте заявку на главной странице, пока идёт таймер, и получите купон.</p>
        <ul className="modal-steps">
          <li>Заполните все поля формы заявки.</li>
          <li>Дождитесь сообщения об успешной отправке.</li>
          <li>Назовите купон при оформлении заказа.</li>
        </ul>
        <p>Одно нажатие на «Понятно» — и можно играть дальше.</p>
        <button type="button" className="btn" onClick={closeRules}>Понятно</button>
      </Modal>
    </>
  );
}
