# Operations

My cheat sheet for running jagritsheoran.dev. How it was set up is in [deployment.md](deployment.md#deploying-to-a-vm).

The setup: Azure for Students VM `jagrit-site` (resource group `jagrit-site`, India South Central, Ubuntu 24.04, B2ats_v2: 2 vCPU, 1 GiB RAM, 2 GB swap). User `jagrit`, repo in `~/cpp-https-server` on the `site` branch, Release build in `build-release/` with g++-14. The systemd unit `site` runs it as `jagrit` on port 443 with `--threads 32 --root www --data /home/jagrit/site-data`.

## 1. Connecting

```sh
ssh -i ~/.ssh/jagrit-site_key.pem jagrit@jagritsheoran.dev   # log in to the VM
chmod 600 ~/.ssh/jagrit-site_key.pem                         # if ssh says the key's permissions are too open
```

With this in `~/.ssh/config` on my laptop, `ssh site` is enough:

```
Host site
    HostName jagritsheoran.dev
    User jagrit
    IdentityFile ~/.ssh/jagrit-site_key.pem
```

Keep a backup of the `.pem` somewhere safe. If it's lost: Azure portal → VM → Help → Reset password, and choose to reset the SSH public key.

## 2. Deploying changes

On my laptop:

```sh
git switch main && git push origin main                    # server changes go to main first
git switch site && git merge main && git push origin site  # then into site, and push
```

On the VM:

```sh
cd ~/cpp-https-server && git pull       # get the new commits
cmake --build build-release -j1         # only if C++ changed; one job, so it fits in memory
sudo systemctl restart site             # load the new build (harmless if only www/ changed)
```

Changes in `www/` need no rebuild: the server reads files on every request. Then check:

```sh
curl -sI https://jagritsheoran.dev | head -1   # should print HTTP/1.1 200 OK
```

## 3. Is it running?

```sh
systemctl status site          # running or not, since when, last few log lines
sudo systemctl restart site    # restart it
sudo systemctl stop site       # stop it
sudo systemctl start site      # start it again
```

## 4. Logs

```sh
journalctl -u site -f                 # follow the log live (Ctrl+C to quit)
journalctl -u site -n 50              # the last 50 lines
journalctl -u site --since today      # everything since midnight
journalctl -u site --since today | grep -o 'connection from : [0-9a-f.:]*' | awk '{print $NF}' | sort | uniq -c | sort -rn | head   # connections per IP today
ss -tn state established '( sport = :443 )'   # open connections right now
```

If log lines show up late, it's stdout buffering. Put `/usr/bin/stdbuf -oL` in front of the server path in `ExecStart`, then daemon-reload and restart (section 5).

## 5. Changing the service

```sh
sudo nano /etc/systemd/system/site.service                 # edit the unit
sudo systemctl daemon-reload && sudo systemctl restart site   # apply the change
```

## 6. Certificate

Let's Encrypt, through certbot in standalone mode, which needs port 80 free (nothing else uses it). A timer renews it by itself about every 60 days, and the deploy hook `/etc/letsencrypt/renewal-hooks/deploy/restart-site.sh` restarts the service so the new certificate is loaded.

```sh
sudo certbot certificates            # domains and expiry date
sudo certbot renew --dry-run         # rehearse a renewal without changing anything
systemctl list-timers certbot.timer  # when the next automatic check runs
```

## 7. The like counter

The count is one number in `/home/jagrit/site-data/likes.txt`.

```sh
cat ~/site-data/likes.txt                                                  # on the VM: read the count
scp site:site-data/likes.txt ~/likes-backup-$(date +%F).txt                # on my laptop: back it up
curl -s https://jagritsheoran.dev/api/likes                                # from anywhere: the same count, as JSON
```

## 8. Keeping the machine healthy

```sh
sudo apt update && sudo apt upgrade -y   # security updates
cat /var/run/reboot-required             # exists if a new kernel is waiting
sudo reboot                              # the site comes back by itself after boot
free -h                                  # memory and swap
df -h /                                  # disk space
```

## 9. When the site is down

Go down the list until something looks wrong:

```sh
systemctl status site              # 1. is the service running?
journalctl -u site -n 50           # 2. why did it stop? (bad certificate, port in use, ...)
sudo ss -tlnp | grep 443           # 3. is anything listening on 443?
```

4. Is the VM running? Azure portal → `jagrit-site`.
5. Does DNS still point at the VM? From my laptop:

```sh
dig +short jagritsheoran.dev       # should print the VM's IP
```

## 10. Dates to remember

- **2027-12-22:** Azure for Students credit expires. Renew the student offer before then.
- **December 2027:** the domain renews at Hostinger (auto-renew is on).
