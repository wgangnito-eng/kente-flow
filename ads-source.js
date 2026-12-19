import { AdMob, MaxAdContentRating, InterstitialAdPluginEvents, RewardAdPluginEvents } from '@capacitor-community/admob';

var cfg = window.KF_ADS_CONFIG || {};
var native = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
var EVERY = cfg.interstitialEvery || 2;
var FREE = cfg.freeLevels == null ? 2 : cfg.freeLevels;
var MIN_GAP = (cfg.minSecondsBetween || 150) * 1000;
var initPromise = null, interReady = false, rewardReady = false, finished = 0, lastInter = 0, pending = null;
var rewardCb = null, rewardGot = false;

function release() { var f = pending; pending = null; if (f) f(); }

function prepareInter() {
  if (!cfg.interstitialId) return;
  AdMob.prepareInterstitial({ adId: cfg.interstitialId, isTesting: !!cfg.testing, npa: true }).catch(function () { interReady = false; });
}
function prepareReward() {
  if (!cfg.rewardedId) return;
  AdMob.prepareRewardVideoAd({ adId: cfg.rewardedId, isTesting: !!cfg.testing, npa: true }).catch(function () { rewardReady = false; });
}
function endReward(ok, reason) {
  var cb = rewardCb; rewardCb = null;
  if (cb) cb(ok, reason);
}

function init() {
  if (!native) return Promise.resolve(false);
  if (initPromise) return initPromise;
  initPromise = AdMob.initialize({
    initializeForTesting: !!cfg.testing,
    maxAdContentRating: MaxAdContentRating.General
  }).then(function () {
    AdMob.addListener(InterstitialAdPluginEvents.Loaded, function () { interReady = true; });
    AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, function () { interReady = false; });
    AdMob.addListener(InterstitialAdPluginEvents.Dismissed, function () { interReady = false; release(); prepareInter(); });
    AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, function () { interReady = false; release(); });

    AdMob.addListener(RewardAdPluginEvents.Loaded, function () { rewardReady = true; });
    AdMob.addListener(RewardAdPluginEvents.FailedToLoad, function () { rewardReady = false; });
    AdMob.addListener(RewardAdPluginEvents.Rewarded, function () { rewardGot = true; });
    AdMob.addListener(RewardAdPluginEvents.Dismissed, function () {
      rewardReady = false; prepareReward();
      endReward(rewardGot, rewardGot ? '' : 'skipped');
    });
    AdMob.addListener(RewardAdPluginEvents.FailedToShow, function () { rewardReady = false; prepareReward(); endReward(false, 'unavailable'); });
    prepareInter();
    prepareReward();
    return true;
  }).catch(function () { return false; });
  return initPromise;
}

window.KfAds = {
  native: native,
  /* Appelé à chaque niveau terminé (écran de victoire). */
  levelFinished: function () { finished++; },
  /* Pause plein écran seulement entre deux niveaux, espacée, jamais pendant le jeu. */
  maybeInterstitial: function (done) {
    var due = native && interReady && finished > FREE && finished % EVERY === 0 && Date.now() - lastInter > MIN_GAP;
    if (!due) { done(); return; }
    pending = done; lastInter = Date.now();
    AdMob.showInterstitial().catch(function () { release(); });
    setTimeout(release, 45000);
  },
  /* Pub vidéo « en échange d'une aide » : proposée au joueur, jamais imposée.
     cb(true) = récompense méritée ; cb(false, 'unavailable') = pas de pub prête ; cb(false, 'skipped') = fermée trop tôt. */
  showRewarded: function (cb) {
    if (!native) { cb(true); return; }
    if (!rewardReady) { prepareReward(); cb(false, 'unavailable'); return; }
    rewardCb = cb; rewardGot = false;
    AdMob.showRewardVideoAd().catch(function () { endReward(false, 'unavailable'); });
    setTimeout(function () { if (rewardCb) endReward(false, 'unavailable'); }, 120000);
  }
};
init();
