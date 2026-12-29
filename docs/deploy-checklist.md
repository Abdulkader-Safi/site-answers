# Deployment checklist

For putting Site Answers on a server that has Docker, Compose and Caddy. Work from top to bottom. In the commands, replace `bot.example.com` with your own address and `my-server` with the name you use for SSH.

## 1. Have these ready

- [ ] The address for the bot, such as `bot.example.com`
- [ ] An SMTP account for outgoing email: server, port, user, password and sender address
- [ ] The email address that gets the requests of visitors
- [ ] The link to your calendar, if the bot books calls
- [ ] A password manager for the secrets of step 3

## 2. Check the server

- [ ] The address points at the server. Both commands print the same number:

  ```
  dig +short bot.example.com
  ssh my-server 'curl -s4 https://ifconfig.me'
  ```

- [ ] At least 4 GB under "available", because the app is built on the server. Running it takes up to 2 GB. `free -m`
- [ ] At least 10 GB of free disk. `df -h /`
- [ ] Port 3040 is free. This prints nothing when it is:

  ```
  ss -tln | grep :3040
  docker ps -a --format '{{.Names}} {{.Ports}}' | grep 3040
  ```

## 3. Install

- [ ] Get the code

  ```
  sudo mkdir /var/www/bot.example.com && sudo chown $USER: /var/www/bot.example.com
  git clone https://github.com/Abdulkader-Safi/site-answers.git /var/www/bot.example.com
  cd /var/www/bot.example.com
  ```

- [ ] Make the settings, with three new secrets. Do this once only: new secrets lock an install that is already running out of its database.

  ```
  cp -n .env.example .env && chmod 600 .env
  for name in POSTGRES_PASSWORD PAYLOAD_SECRET ENCRYPTION_KEY; do
    sed -i "s/^$name=$/$name=$(openssl rand -hex 32)/" .env
  done
  ```

- [ ] Fill in `PUBLIC_URL` and the SMTP account in `.env`. Put a value with spaces, `#` or `$` in single quotes
- [ ] Copy `.env` to your password manager
- [ ] Start it. The first time takes some minutes

  ```
  docker compose up -d --build --wait
  docker compose ps
  curl -i http://127.0.0.1:3040/healthz
  ```

  `app`, `postgres` and `backup` say healthy, and the last command gives 200.

## 4. Put it on the web

Have the next step ready before this one: until the first account exists, anyone who opens the page can make it and becomes the admin.

- [ ] Add the address to Caddy, for example in `/etc/caddy/sites-available/bot.example.com` with a link in `sites-enabled`:

  ```
  bot.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3040
  }
  ```

- [ ] Check it and reload

  ```
  sudo caddy validate --config /etc/caddy/Caddyfile
  sudo systemctl reload caddy
  ```

- [ ] Open `https://bot.example.com/admin` straight away and make the first account, with a long password

## 5. Set up the bot

- [ ] Make the project, with the website under allowed websites, such as `https://example.com`
- [ ] Set its time zone, and the email address under "Send requests to"
- [ ] Look: name, colours, button and greeting. Privacy: the text and the link to your privacy page
- [ ] Add the sitemap and import. Look at what failed
- [ ] Write the main answers, about 20, and have the owner read them. Publish them
- [ ] Make the actions, such as "Book a meeting" and "Start a project", and press "Send a test" for each
- [ ] Choose the contact action, and the questions on the opening screen
- [ ] Try about 20 questions on the test page, in the words of a visitor

## 6. Try it before visitors do

- [ ] Put the script tag on one page that nobody visits, or on a copy of the website
- [ ] The chat opens and answers. The browser's console shows no errors
- [ ] Send one real request. It is under Requests, and the email arrives, not in spam
- [ ] "Forgot password" sends an email
- [ ] Try it on an iPhone and an Android phone: the keyboard does not cover the question box
- [ ] With VoiceOver on, a new answer is read out once
- [ ] Sign in as an editor of another project, if there is one. This project is not in the list

## 7. Backups

- [ ] Make one now, and see the file

  ```
  docker compose exec backup sh /backup.sh now
  docker compose exec backup ls -lh /backups
  ```

- [ ] Copy them to another computer every day. This works for a user who may use Docker, without root. Run it on that computer:

  ```
  mkdir -p my-bot-backups && chmod 700 my-bot-backups
  ssh my-server 'cd /var/www/bot.example.com && docker compose exec -T backup tar -C /backups -cf - .' | tar -xf - -C my-bot-backups
  ```

- [ ] Put one back once, before the launch. "Backups" in the README says how

## 8. Launch

- [ ] The owner says yes to the live bot
- [ ] Put the script tag on every page, before `</body>`
- [ ] Open three pages of the website, and ask something on each

## 9. Connect Claude

- [ ] Claude Code: `claude mcp add --transport http site-answers https://bot.example.com/mcp`, then `claude mcp login site-answers`
- [ ] Claude Cowork: add `https://bot.example.com/mcp` as a connector
- [ ] Copy the skill in `skills/site-answers-content`
- [ ] Ask for the list of projects. Leave "May publish" and "Full access" off, unless you want them. With full access Claude can read what visitors sent

## 10. The first week

- [ ] After one day: `docker compose ps` says healthy, and there is a new backup
- [ ] After the first night: the import ran, and the source shows its result
- [ ] Go through Missed questions every day or two
- [ ] `docker stats --no-stream` shows less than 1.5 GB for the app

## Update

```
docker compose exec backup sh /backup.sh now
git pull
docker compose up -d --build --wait
```

Changes to the database run by themselves at the start.

## When something goes wrong

- It does not start: `docker compose logs --tail 50 app`
- The web address gives 502: the app is not running, or the port in Caddy is another than `APP_PORT`
- An update broke it: go back to the version before with `git checkout <commit>`, put back the backup from before the update, and start again with `docker compose up -d --build --wait`
- The bot has to go now: take the script tag off the website. Everything else can wait
