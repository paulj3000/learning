import { useEffect, useState } from 'react';
import styles from './TreasureCollection.module.css';
import { getOwnedItems } from './api';
import { buildCollection, setProgressLabel, type Collection, type OwnedItem } from './collection';
import { ALL_COLLECTIBLE_SETS, ALL_ITEMS } from './content';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; collection: Collection; truncated: boolean };

interface TreasureCollectionProps {
  childId: string;
}

/**
 * The child's treasure collection (Trello AP-07), shown on the "Treasures" page.
 *
 * Everything here is a record the server kept when the child earned it: keepsakes (achievements),
 * collectible sets with "3 of 5 found", loose treasures and quest items. Nothing is granted, spent
 * or taken away from this screen, and there is no XP, coin, level, rank or comparison (ADR-011;
 * CLAUDE.md pillar 7). It loads on its own, so a failure here leaves the adventure log working.
 */
export function TreasureCollection({ childId }: TreasureCollectionProps) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    getOwnedItems(childId)
      .then(({ items, truncated }) => {
        if (cancelled) return;
        setState({
          status: 'ready',
          collection: buildCollection(items, ALL_COLLECTIBLE_SETS, ALL_ITEMS),
          truncated,
        });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [childId]);

  return (
    <section className={styles.collection} aria-labelledby="treasure-collection-heading">
      <h2 id="treasure-collection-heading" className={styles.heading}>
        Your treasures
      </h2>
      {state.status === 'loading' ? (
        <p className={styles.lead} aria-live="polite">
          Opening your treasure chest...
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p className={styles.lead} role="alert">
          We could not open your treasure chest right now.
        </p>
      ) : null}
      {state.status === 'ready' ? (
        <CollectionBody collection={state.collection} truncated={state.truncated} />
      ) : null}
    </section>
  );
}

function CollectionBody({ collection, truncated }: { collection: Collection; truncated: boolean }) {
  if (collection.total === 0) {
    return (
      <p className={styles.lead}>
        No treasures yet. Open a chest or help someone on the island to find your first one.
      </p>
    );
  }
  return (
    <>
      <p className={styles.lead}>
        You have found {collection.total} {collection.total === 1 ? 'treasure' : 'treasures'}.
      </p>
      {collection.keepsakes.length > 0 ? (
        <ItemGroup title="Keepsakes" items={collection.keepsakes} />
      ) : null}
      {collection.sets.length > 0 ? (
        <div className={styles.group}>
          <h3 className={styles.groupTitle}>Collections</h3>
          <ul className={styles.list}>
            {collection.sets.map((set) => (
              <li className={styles.entry} key={set.setId}>
                <p className={styles.entryTitle}>
                  {set.isComplete ? <span aria-hidden="true">🏆 </span> : null}
                  {set.displayName}
                </p>
                <p className={styles.entryMeta}>{setProgressLabel(set)}</p>
                {set.completionMessage ? (
                  <p className={styles.entryNote}>{set.completionMessage}</p>
                ) : null}
                <ul className={styles.chips} aria-label={`${set.displayName} finds`}>
                  {set.items.map((item) => (
                    <li className={styles.chip} key={item.itemId}>
                      {item.displayName}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {collection.treasures.length > 0 ? (
        <ItemGroup title="Treasures" items={collection.treasures} />
      ) : null}
      {collection.questItems.length > 0 ? (
        <ItemGroup title="Quest items" items={collection.questItems} />
      ) : null}
      {truncated ? (
        <p className={styles.lead}>These are your newest treasures. You have even more!</p>
      ) : null}
    </>
  );
}

function ItemGroup({ title, items }: { title: string; items: readonly OwnedItem[] }) {
  return (
    <div className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <ul className={styles.list}>
        {items.map((item) => (
          <li className={styles.entry} key={item.itemId}>
            <p className={styles.entryTitle}>{item.displayName}</p>
            {item.description ? <p className={styles.entryMeta}>{item.description}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
