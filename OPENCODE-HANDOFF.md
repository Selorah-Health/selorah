# OpenCode handoff - Selorah Health

This file was written during the Windows -> Zorin OS migration. It is safe to delete once you no
longer need it (it is not part of the app).

## Where the recovered data is

```
/home/ravenspy/.local/share/opencode/imported-desktop-sessions/
```

Key files:

- `RESUME-PROMPT.md` - paste this into a new OpenCode session to resume the work.
- `selorah-session-context.md` - full recovered context (objectives, requirements, completed work,
  blockers, next steps, relevant files, credentials/context notes).
- `selorah-last-activity.md` - what was happening at 14:18-14:20 on 2026-10-30, including the
  interrupted `tsc` check and the iOS paint-hole bisect findings.
- `prompts.md` / `prompt-history.json` - all 57 old prompts with images.

## What could not be recovered

The old conversation database was never copied from Windows. If the old disk is available, copy
these three files together from:

```
C:\Users\ASUS\.local\share\opencode\opencode.db
C:\Users\ASUS\.local\share\opencode\opencode.db-wal
C:\Users\ASUS\.local\share\opencode\opencode.db-shm
```

Without them, the old sessions cannot be reopened as full transcripts.

## Exact state when the old session stopped

Session `ses_e87a179fcffeqdmsygi5xDjfbP` ("Selorah Health offline PWA polish"), 2026-10-30 14:20:59.

Recently completed (not yet type-checked):

- `frontend/src/components/dashboard/Profile.tsx`
  - gender-based default avatar: `displayAvatar = avatarUrl || (gender ? defaultAvatarForGender(gender) : '')`
  - preset picker marks the gender default as selected
  - emergency contacts delete immediately through Supabase `patient_profiles.emergency_contacts`
  - "What's New" opens from initial state via `useState(() => !readSeenRelease())`; old 500 ms
    timer effect removed

In flight:

- `npx tsc --noEmit` was started in `frontend`; the result was never seen. **Re-run it first.**
- iOS WebKit white/blank paint hole: `bisect2` showed the bug is **intermittent** (baseline had
  no hole in that run, but did in `bisect1`), so single-run CSS bisects are unreliable.

## Do this first

```sh
cd /home/ravenspy/selorah
git status
git log --oneline -5
cd frontend && npx tsc --noEmit
```

Then read `selorah-session-context.md` and continue the Active list. Do not commit or push until
the consolidated change summary has been reviewed and approved.
