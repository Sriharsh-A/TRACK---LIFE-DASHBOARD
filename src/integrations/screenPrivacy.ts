import { requireOptionalNativeModule } from 'expo';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

/** modules/track-privacy. Missing in builds made before it was added. */
const native = requireOptionalNativeModule<{ recentsHidden: boolean }>('TrackPrivacy');

/** True when Android itself leaves TRACK out of recent-apps previews, whatever the screenshot setting is. */
export const recentsHidden = native?.recentsHidden === true;

/** Android refuses screenshots, recordings and previews while this is on. */
export function setCaptureBlocked(blocked: boolean): void {
  void (blocked ? preventScreenCaptureAsync() : allowScreenCaptureAsync()).catch(() => undefined);
}
