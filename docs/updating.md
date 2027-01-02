# Updating

Pinbin never updates itself. `compose.yaml` names one release, such as `0.4.0`, and this one stays until you change the number. [What is new](../CHANGELOG.md) lists the releases.

## Get a new release

Run these in the folder with `compose.yaml`.

1. Stop Pinbin, and make a copy of your records:

   ```bash
   docker compose down
   cp -a data data-before
   ```

   If a folder `data-before` is there from the last time, give the new one another name.
2. In `compose.yaml`, write the new number at the end of the line `image`.
3. Start it again:

   ```bash
   docker compose up -d
   ```

4. Run `docker compose ps`. After about half a minute, it says `(healthy)`. Open Pinbin and look at one of your projects.

## Go back

An older Pinbin cannot always read the records of a newer one. Then it refuses to start, and it changes nothing. So go back with your copy:

1. Run `docker compose down`.
2. Give `data` another name, such as `data-new`, and give `data-before` the name `data`.
3. In `compose.yaml`, write the old number again.
4. Run `docker compose up -d`.

What you changed after the update is only in `data-new`.

## The numbers

Each release has its own number, and a number never changes its content. `latest` is always the newest release. It is better to write a number, so that you choose the day of an update.
