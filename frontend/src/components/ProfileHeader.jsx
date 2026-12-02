import { useState, useRef } from "react";
import toast from "react-hot-toast";
import { prepareImage } from "../lib/image";
import Avatar from "./Avatar";
import { useAuthStore } from "../store/useAuthStore";
import { useThemeStore } from "../store/useThemeStore";
import { useChatStore } from "../store/useChatStore";

const mouseClickSound = new Audio("/sounds/mouse-click.mp3");

function ProfileHeader() {
  const { logout, authUser, updateProfile } = useAuthStore();
  const { isSoundEnabled, toggleSound, isNotificationsEnabled, toggleNotifications } = useChatStore();
  const { theme, toggleTheme } = useThemeStore();
  const [selectedImg, setSelectedImg] = useState(null);

  const fileInputRef = useRef(null);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // avatars are shown small, so 512px is plenty (and keeps the upload tiny)
      const base64Image = await prepareImage(file, { maxDimension: 512 });
      setSelectedImg(base64Image); // show it immediately
      const ok = await updateProfile({ profilePic: base64Image });
      if (!ok) setSelectedImg(null); // upload failed: go back to the real picture
    } catch (error) {
      toast.error(error.message || "Couldn't use that image");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""; // allow picking the same file again
    }
  };

  const Row = ({ label, on, onClick }) => (
    <button onClick={onClick} className="w-full flex items-center justify-between py-3.5 text-left">
      <span className="text-cream">{label}</span>
      <span className={`h-6 w-11 rounded-full p-0.5 flex ${on ? "bg-sage justify-end" : "bg-cream/15 justify-start"}`}>
        <span className={`size-5 rounded-full ${on ? "bg-bg" : "bg-cream/60"}`} />
      </span>
    </button>
  );

  return (
    <div className="flex flex-col items-center">
      <div className="w-full rounded-3xl bg-bg overflow-hidden flex flex-col items-center pb-6">
        <div className="h-24 w-full bg-gold/45" />
        <button
          className="-mt-14 size-28 rounded-full relative group ring-4 ring-bg"
          onClick={() => fileInputRef.current.click()}
          aria-label="Change photo"
        >
          <Avatar src={selectedImg || authUser.profilePic} name={authUser.fullName} className="size-28" />
          <span className="absolute inset-0 rounded-full bg-sage/60 text-bg text-xs opacity-0 group-hover:opacity-100 flex items-center justify-center">
            Change
          </span>
        </button>
        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} className="hidden" />
        <h2 className="font-display text-xl text-cream mt-3">{authUser.fullName}</h2>
        <p className="text-cream/55 text-sm">{authUser.email}</p>
      </div>

      <div className="w-full mt-4 bg-bg rounded-2xl px-4 divide-y divide-gold/40">
        <Row
          label="Message sounds"
          on={isSoundEnabled}
          onClick={() => {
            mouseClickSound.currentTime = 0;
            mouseClickSound.play().catch((error) => console.log("Audio play failed:", error));
            toggleSound();
          }}
        />
        <Row label="Dark theme" on={theme === "dark"} onClick={toggleTheme} />
        <Row label="Notifications" on={isNotificationsEnabled} onClick={toggleNotifications} />
      </div>

      <button onClick={logout} className="w-full mt-4 bg-sage text-bg rounded-full py-3.5 font-medium shadow-lg shadow-sage/20 hover:bg-sage/90">
        Log out
      </button>
    </div>
  );
}
export default ProfileHeader;
