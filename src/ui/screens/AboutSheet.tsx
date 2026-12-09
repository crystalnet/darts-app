import { PHOTO_CREDITS, gameName } from '../games';
import { Sheet } from '../ds/components/Sheet';
import { ListRow } from '../ds/molecules';
import { Button } from '../ds/atoms';

/** Photo credits for the game images (licence terms require attribution). */
export default function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="About">
      {PHOTO_CREDITS.map((c) => (
        <ListRow
          key={c.game}
          title={`${gameName(c.game)}: ${c.title}`}
          meta={
            <>
              {c.author ? `${c.author}, ` : ''}
              {c.licence} ·{' '}
              <a href={c.url} target="_blank" rel="noreferrer">
                Source
              </a>
            </>
          }
        />
      ))}
      <Button variant="tonal" size="l" block onClick={onClose}>
        Close
      </Button>
    </Sheet>
  );
}
