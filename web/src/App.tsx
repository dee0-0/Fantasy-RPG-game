import { Home } from "./components/Home";
import { RoomPage } from "./components/RoomPage";
import { useHash } from "./lib/hooks";
import { hashForRoom, roomCodeFromHash } from "./lib/route";

/**
 * Oberste Komponente. "Seiten" werden über die Adresse nach dem # gewählt:
 *   #/raum/ABCDEF  -> Raum
 *   sonst          -> Startseite
 */
export function App() {
  const code = roomCodeFromHash(useHash());

  if (!code) {
    return <Home onEnterRoom={(c) => (window.location.hash = hashForRoom(c))} />;
  }
  // key={code}: Beim Wechsel in einen anderen Raum wird alles frisch aufgebaut.
  return <RoomPage key={code} code={code} onLeave={() => (window.location.hash = "")} />;
}
