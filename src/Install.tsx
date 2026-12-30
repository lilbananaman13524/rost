import { useEffect, useState } from "react";
import { Download } from "lucide-react";
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let pending: InstallPrompt | undefined;
let installed = false;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as InstallPrompt;
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pending = undefined;
});
export function Install() {
  const [hidden, hide] = useState(
    installed ||
      matchMedia("(display-mode: standalone)").matches ||
      !!(navigator as Navigator & { standalone?: boolean }).standalone,
  );
  const [help, show] = useState(false);
  useEffect(() => {
    const done = () => hide(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (hidden) return null;
  async function install() {
    if (pending) {
      const event = pending;
      pending = undefined;
      try {
        await event.prompt();
        if ((await event.userChoice).outcome === "accepted") hide(true);
        return;
      } catch {
        show(true);
        return;
      }
    }
    show(!help);
  }
  return (
    <div className="install">
      <button onClick={install}>
        <Download size={17} />
        Установить приложение
      </button>
      {help && (
        <p role="status">
          На iPhone открой сайт в Safari и нажми «Поделиться» → «На экран
          Домой». На Android в меню Chrome выбери «Добавить на главный экран» →
          «Установить». На компьютере используй значок установки в адресной
          строке Chrome или Edge.
        </p>
      )}
    </div>
  );
}
