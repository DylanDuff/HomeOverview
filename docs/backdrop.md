# Background photo

One household-wide photo setting, shared by every screen and by every
theme whose backdrop is `photo` (`THEME_BACKDROPS` in
`shared/types/theme.ts`). Gallery is the first such theme; a new theme
gets the same photo and settings by declaring `photo` there.

## Sources

| Source     | What shows                                                  | Needs                    |
| ---------- | ----------------------------------------------------------- | ------------------------ |
| `upload`   | One image uploaded in Settings                              | Nothing                  |
| `unsplash` | One Unsplash photo picked from a search in Settings         | Unsplash access key      |
| `topic`    | Random Unsplash photos of a subject, a new one every 15 min, hour, 6 hours or day | Unsplash access key |

Settings > Appearance > Background photo (shown while a photo theme is on).
The Unsplash key is free: unsplash.com/developers, create an app, copy its
Access Key. It is checked with Unsplash, sealed with `NUXT_EMAIL_KEY`
(`server/utils/secretBox.ts`, like the Seerr key) and never sent back.

## Where things live

| Piece                                   | File                                         |
| --------------------------------------- | -------------------------------------------- |
| Types (`BackdropPhoto`, config view/input) | `shared/types/backdrop.ts`                |
| Settings storage, validation, upload    | `server/utils/backdropConfig.ts` (`config` mount key `backdrop`; image bytes in the `backdrop` mount, `.data/backdrop`) |
| Current photo, topic rotation           | `server/utils/backdrop.ts`                   |
| Unsplash API calls                      | `server/utils/unsplash.ts`                   |
| Boot                                    | `server/plugins/backdrop.ts`                 |
| Client state                            | `app/stores/backdrop.ts` (`useBackdropStore`) |
| Drawing                                 | `app/components/PhotoBackdrop.vue`           |
| Settings UI                             | `components/settings/BackdropPhoto.vue`, `UnsplashKey.vue`, `UnsplashPicker.vue` |

## API

| Route                               | Does                                                       |
| ----------------------------------- | ---------------------------------------------------------- |
| `GET /api/backdrop`                 | The current `BackdropPhoto`, or `null`                     |
| `GET /api/backdrop/config`          | `BackdropConfigView` (no key)                              |
| `PUT /api/backdrop/config`          | Any of `{ source, photoId, topic, intervalMinutes, unsplashKey }`; fields left out are kept. A source must have what it needs (400 otherwise). |
| `DELETE /api/backdrop/unsplash-key` | Forgets the key; an Unsplash source falls back to the upload (or none) |
| `GET /api/backdrop/search?q=&page=` | 24 landscape Unsplash results for the picker               |
| `PUT /api/backdrop/upload`          | Body = the image (JPEG, PNG or WebP, 12 MB max) with its Content-Type. Becomes the source. |
| `GET /api/backdrop/upload?v=`       | The uploaded image, cached for good (`v` changes per upload) |

Live: `{ kind: 'backdrop', photo }` on `/api/ha/stream`, also in the
on-connect snapshot.

## Behaviour

- **Photo ids, not URLs.** Settings sends `photoId`; the server looks the
  photo up with its own key. The page can't plant URLs, and the key is only
  ever sent to `api.unsplash.com` (`trackUnsplashView` checks the origin).
- **Unsplash's API guidelines.** Images hotlink `images.unsplash.com`,
  each shown photo triggers its `download_location`, and the dashboard
  credits the photographer with UTM-tagged links (bottom left, dashboard
  only).
- **Rate limits.** Free keys allow 50 requests an hour. Topic mode fetches
  30 photos per call and only calls while a photo theme is on
  (`restartBackdrop()` runs on boot, every settings save and every theme
  change). A failed fetch keeps the current photo and retries next tick;
  the error shows in Settings.
- **Size.** Settings shrinks uploads to 2560px JPEG in the browser
  (`utils/shrinkImage.ts`). Unsplash photos use `srcset` (1280 / 1920 /
  2560 wide), so the frame downloads only what its screen needs.
- **Frame cost.** A new photo is decoded off screen, faded in with
  opacity only, and the old one is removed when the fade ends. Text sits on
  a `--photo-scrim` gradient (theme token); the side panel is a tint with
  blur off on the lightweight path (`--glass-blur`, `data-lite`).
- A photo that fails to load is hidden rather than shown broken.
