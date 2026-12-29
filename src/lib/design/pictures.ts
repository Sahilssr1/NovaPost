/** Storage keys of our own uploaded pictures inside a design ("users/…/x.png" for "/uploads/users/…/x.png"). */
export const picturesIn = (design: unknown) => [...new Set([...JSON.stringify(design).matchAll(/"\/uploads\/([^"?]+)/g)].map((m) => m[1]))];

/** Page mark of a copy made from someone else's shared link: it can be edited and downloaded, but not sold as the user's own work. */
export const SHARED_MARK = "shared:";
