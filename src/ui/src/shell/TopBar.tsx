import { setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useRef, type KeyboardEvent } from 'react';
import { AccountMenu } from '../features/home/AccountMenu';
import { FocusButton } from './Focusable';
import { useT } from './settings';
import './topbar.css';

const icons = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0',
};

/** Fixed bar above every screen: search box, notifications and the account menu. */
export function TopBar({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  // Arrow keys / gamepad can reach the box; once reached the real input takes the keyboard.
  const { ref } = useFocusable<HTMLLabelElement>({
    onFocus: () => input.current?.focus(),
    onEnterPress: () => input.current?.focus(),
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') return; // still takes focus back to the menu
    // Typing and cursor keys belong to the text box, not to the spatial navigation.
    event.nativeEvent.stopPropagation();
    if (event.key === 'ArrowDown' || event.key === 'Enter') {
      event.preventDefault();
      setFocus('content');
    }
  };

  return (
    <header className="topbar">
      <label className="home-search" ref={ref}>
        <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d={icons.search} />
        </svg>
        <input
          ref={input}
          type="search"
          value={query}
          placeholder={t('home.search')}
          aria-label={t('home.search')}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </label>
      {/* Placeholder: creating a lobby and inviting friends comes later. */}
      <FocusButton className="play lobby-button">
        <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {t('home.createLobby')}
      </FocusButton>
      <FocusButton className="icon-button" aria-label={t('home.notifications')}>
        <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
          <path d={icons.bell} />
        </svg>
      </FocusButton>
      <AccountMenu />
    </header>
  );
}
