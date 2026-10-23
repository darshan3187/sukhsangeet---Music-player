import { PlayerProvider } from '../context/PlayerContext';
import PlaylistWorkspace from './PlaylistWorkspace';

export default function PlayerAppShell() {
  return (
    <PlayerProvider>
      <PlaylistWorkspace />
    </PlayerProvider>
  );
}
