import { ParentShell } from '../features/portal/shell';
import { PortalButton } from '../features/portal/ui';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import styles from './ParentDashboard.module.css';
import { ParentAudioSettings } from '../features/child-profile/ParentAudioSettings';
import { ParentPlatformingSettings } from '../features/child-profile/ParentPlatformingSettings';
import { ChildProfileForm } from '../features/child-profile/ChildProfileForm';
import { getChildProfile, updateChildProfile } from '../features/child-profile/api';
import type { ChildProfile, ChildProfileInput } from '../features/child-profile/api';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

export function ChildProfileEdit() {
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [childProfile, setChildProfile] = useState<ChildProfile | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!childId) {
        setLoadState('not-found');
        return;
      }
      try {
        const profile = await getChildProfile(childId);
        if (cancelled) return;
        if (!profile) {
          setLoadState('not-found');
          return;
        }
        setChildProfile(profile);
        setLoadState('ready');
      } catch {
        if (cancelled) return;
        setLoadState('error');
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [childId]);

  async function handleSubmit(input: ChildProfileInput) {
    if (!childId) return;
    return updateChildProfile(childId, input);
  }

  return (
    <ParentShell
      mainClassName={styles.main}
      actions={
        <PortalButton asChild tone="quiet">
          <Link to="/home">Back to dashboard</Link>
        </PortalButton>
      }
    >
      <div className={styles.parentPage}>
        <h1 className={styles.parentPageTitle}>Edit child profile</h1>
        {loadState === 'loading' ? <p>Loading profile...</p> : null}
        {loadState === 'not-found' ? (
          <p role="alert">We could not find that child profile.</p>
        ) : null}
        {loadState === 'error' ? (
          <p className={styles.error} role="alert">
            Something went wrong loading this profile.
          </p>
        ) : null}
        {loadState === 'ready' && childProfile ? (
          <ChildProfileForm
            submitLabel="Save changes"
            initialValue={{
              nickname: childProfile.nickname,
              ageBand: childProfile.ageBand,
              avatarKey: childProfile.avatarKey,
              avatarPhotoKey: childProfile.avatarPhotoKey ?? null,
              interests: (childProfile.interests ?? []).filter((interest): interest is string =>
                Boolean(interest),
              ),
              readingMode: childProfile.readingMode,
            }}
            onSubmit={handleSubmit}
            onSaved={() => navigate('/home')}
          />
        ) : null}
        {loadState === 'ready' && childProfile && childId ? (
          <ParentAudioSettings childId={childId} />
        ) : null}
        {loadState === 'ready' && childProfile && childId ? (
          <ParentPlatformingSettings childId={childId} />
        ) : null}
      </div>
    </ParentShell>
  );
}
