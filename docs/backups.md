# Backups

Everything is in the folder `data`, next to `compose.yaml`. Pinbin can also put your records into one file.

## Make a backup

**Settings → Backup → Download a backup** saves one ZIP file. It has all your records with their history, and the photos. Keep it on another device.

## Restore a backup

1. Open **Settings → Backup → Restore from a file**, and choose the file.
2. Pinbin shows the day of the file, and how many parts, projects and photos it has.
3. Press **Restore**.

The file takes the place of **everything** that is in Pinbin now. Before that, Pinbin saves a copy of what was there, as `data/backups/before-restore-….zip`. It keeps the last five. To go back, restore that file in the same way.

## What the file does not have

Your passkeys, the keys of your agents and the links that you shared are not in the file. So nobody can open your Pinbin with it, and a restore does not change who can sign in.

On a new computer, [make a new passkey](https-address.md#then-make-your-passkey), connect your agent again, and share your links again.

## Move to another computer

1. Download a backup from the old Pinbin.
2. [Set up Pinbin](docker.md) on the new computer, with the same number in `compose.yaml` or a higher one.
3. Restore the file there.

## The folder `data`

| Name | What it is |
| --- | --- |
| `pinbin.db` | All records and their history |
| `photos/` | The photos |
| `access.db` | Passkeys, agents and links. Codes and keys are not readable in it |
| `backups/pinbin-….db` | A copy of the records for each day on which something changed, without the photos. The last 30 stay |
| `backups/before-restore-….zip` | What was there before a restore. The last five stay |

These copies are on the same disk, so they do not help if the disk breaks.

To save everything yourself, run `docker compose stop`, copy the whole folder `data`, and run `docker compose start`. Do not copy it while Pinbin runs, because the copy can be damaged.
