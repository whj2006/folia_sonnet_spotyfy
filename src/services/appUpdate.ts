import { fetchJsonWithRetry } from '../utils/fetchWithTimeout';
import {
    downloadUpdate,
    installUpdate,
    isNativeHttpAvailable,
    nativeGetText,
    watchUpdateDownloadProgress,
    type UpdateDownloadProgress,
} from '../platform/foliaNative';

// 安卓启动与设置页共用这个更新入口。仅接受本仓库明确标记的安卓更新。
export const APP_UPDATE_REPOSITORY = 'whj2006/folia_sonnet_spotyfy';
export const APP_UPDATE_REPOSITORY_URL = `https://github.com/${APP_UPDATE_REPOSITORY}`;
export const APP_UPDATE_RELEASES_PAGE = `${APP_UPDATE_REPOSITORY_URL}/releases`;
export const APP_UPDATE_MANIFEST_URL = `https://api.github.com/repos/${APP_UPDATE_REPOSITORY}/releases?per_page=100`;

const REQUEST_TIMEOUT_MS = 12_000;
const UPDATE_TAG = /^android-v(\d+\.\d+\.\d+(?:\.\d+)?)$/;
const ARM64_APK_NAME = /^[a-z0-9._-]+-arm64(?:-v8a)?\.apk$/i;

export type AppReleaseAsset = {
    name: string;
    /** 直接下载地址：发给系统浏览器就是一次下载。 */
    downloadUrl: string;
    sizeBytes: number;
};

export type AppReleaseInfo = {
    /** 安装包的版本号，例如 0.7.30.0。 */
    version: string;
    /** GitHub 发布标签，例如 android-v0.7.30.0。 */
    tag: string;
    /** Release 标题（可能为空）。 */
    name: string;
    /** Release 页面地址，供「打开发布页」使用。 */
    pageUrl: string;
    /** Release 正文（更新日志）。 */
    notes: string;
    publishedAt: string | null;
    apk: AppReleaseAsset | null;
    aab: AppReleaseAsset | null;
};

export type AppUpdateCheckResult =
  | { status: 'update-available'; currentVersion: string; release: AppReleaseInfo }
  | { status: 'up-to-date'; currentVersion: string; release: AppReleaseInfo }
  | { status: 'failed'; currentVersion: string; message: string };

/**
 * 当前应用版本。
 *
 * `__APP_VERSION__` 是 vite 的 define 注入的全局常量，在 vitest / node 环境下不存在，
 * 所以一律带 typeof 判断（仓库里其它读它的地方也是这个写法）。
 */
export const getCurrentAppVersion = (): string => (
    typeof __APP_VERSION__ === 'undefined' ? '0.0.0' : __APP_VERSION__
);

type ParsedVersion = {
    /**
   * 版本号数字段，缺失的按 0 补齐。
   *
   * 第四段是给 `0.7.19.1` 这种**四位版本号**留的（strict semver 只认三段，但
   * 应用侧一直在用四位）。只认三段的话它会被判成「解析不了」而退回字符串比较 ——
   * 字符串比较在 `0.7.9` vs `0.7.19` 这种位数不同的地方就会比错方向。
   */
    numbers: [number, number, number, number];
    /** 预发布标识（`-beta.1` 里的 `beta.1`）；正式版为 null。 */
    prerelease: string | null;
};

/**
 * 解析版本号。认 `[v]X[.Y][.Z][.W][-pre][+build]` 这种形状。
 * build 元数据（`+build.7`）直接丢掉 —— 它不参与比较，而 semver 规定带它的版本
 * 与不带它的**相等**，当成预发布标识会让「0.7.19+build.7」被误判成比 0.7.19 旧。
 */
export const parseAppVersion = (value: string): ParsedVersion | null => {
    const trimmed = value.trim().replace(/^v/i, '');
    const matched = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(trimmed);
    if (!matched) return null;
    return {
        numbers: [
            Number(matched[1] ?? 0),
            Number(matched[2] ?? 0),
            Number(matched[3] ?? 0),
            Number(matched[4] ?? 0),
        ],
        prerelease: matched[5] ?? null,
    };
};

/**
 * 比较版本号：a > b 返回正数，a < b 返回负数，相等返回 0。
 *
 * 预发布排在同一个正式版**之前**（0.7.19-beta.1 < 0.7.19），这是 semver 的约定，
 * 也正好是我们需要的行为：装了 beta 的人应该能收到正式版的更新提示。
 * 两个都是预发布时按标识逐段比（数字段按数值比），比不出来就当相等 —— 宁可漏一次
 * 提示，也不要因为比错方向把人从新版赶回旧版。
 */
export const compareAppVersions = (a: string, b: string): number => {
    const left = parseAppVersion(a);
    const right = parseAppVersion(b);
    if (!left || !right) {
    // 解析不了就按字符串比，至少不会崩。
        return a === b ? 0 : a > b ? 1 : -1;
    }

    for (let index = 0; index < left.numbers.length; index += 1) {
        if (left.numbers[index] !== right.numbers[index]) {
            return left.numbers[index] - right.numbers[index];
        }
    }

    if (left.prerelease === right.prerelease) return 0;
    if (left.prerelease === null) return 1;
    if (right.prerelease === null) return -1;

    const leftParts = left.prerelease.split('.');
    const rightParts = right.prerelease.split('.');
    for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
        const leftPart = leftParts[index];
        const rightPart = rightParts[index];
        if (leftPart === rightPart) continue;
        // 段数少的那个更小（beta < beta.1）。
        if (leftPart === undefined) return -1;
        if (rightPart === undefined) return 1;
        const leftNumber = Number(leftPart);
        const rightNumber = Number(rightPart);
        const bothNumeric = !Number.isNaN(leftNumber) && !Number.isNaN(rightNumber);
        if (bothNumeric && leftNumber !== rightNumber) return leftNumber - rightNumber;
        if (!bothNumeric) return leftPart > rightPart ? 1 : -1;
    }
    return 0;
};

/**
 * 解析产物后缀名。`folia-sonnet-0.7.19-release.apk` → `apk`。
 * 带查询串的地址也认（GitHub 的 browser_download_url 不带，但别的地方可能带）。
 */
const assetExtensionOf = (name: string): string => {
    const withoutQuery = name.split('?')[0];
    const dot = withoutQuery.lastIndexOf('.');
    return dot === -1 ? '' : withoutQuery.slice(dot + 1).toLowerCase();
};

/**
 * 从 Release 的产物里挑出要装的那一个。
 *
 * 只按后缀挑，不认文件名格式：CI 现在叫 `folia-sonnet-<version>-release.apk`，
 * 但名字会变（换版本号拼法、加渠道后缀），而后缀不会。同一后缀有多个时优先带
 * `release` 的，其次取体积大的（真正的安装包总比校验文件大）。
 */
export const pickReleaseAsset = (
    assets: Array<{ name?: string; browser_download_url?: string; size?: number }> | undefined,
    extension: string,
): AppReleaseAsset | null => {
    const candidates = (assets ?? [])
        .filter((asset): asset is { name: string; browser_download_url: string; size?: number } => (
            typeof asset?.name === 'string'
      && typeof asset.browser_download_url === 'string'
      && assetExtensionOf(asset.name) === extension
        ));
    if (candidates.length === 0) return null;

    const preferred = candidates.filter(asset => /release/i.test(asset.name));
    const pool = preferred.length > 0 ? preferred : candidates;
    const chosen = pool.reduce((best, asset) => ((asset.size ?? 0) > (best.size ?? 0) ? asset : best));
    return {
        name: chosen.name,
        downloadUrl: chosen.browser_download_url,
        sizeBytes: chosen.size ?? 0,
    };
};

type GithubReleasePayload = {
    tag_name?: unknown;
    name?: unknown;
    body?: unknown;
    published_at?: unknown;
    draft?: unknown;
    assets?: unknown;
};

type GithubAssetPayload = {
    name?: unknown;
    browser_download_url?: unknown;
    size?: unknown;
    state?: unknown;
};

const toReleaseInfo = (value: unknown): AppReleaseInfo | null => {
    if (!value || typeof value !== 'object') return null;
    const payload = value as GithubReleasePayload;
    const tag = payload.tag_name;
    if (payload.draft !== false || typeof tag !== 'string') return null;
    const version = UPDATE_TAG.exec(tag)?.[1];
    if (!version) return null;

    const assets: unknown[] = Array.isArray(payload.assets) ? payload.assets : [];
    const trustedAssets = assets.flatMap((value) => {
        if (!value || typeof value !== 'object') return [];
        const asset = value as GithubAssetPayload;
        const name = asset.name;
        if (asset.state !== 'uploaded' || typeof name !== 'string' || !ARM64_APK_NAME.test(name) || /(?:^|[-_.])unsigned(?:[-_.]|$)/i.test(name)) return [];
        const url = `${APP_UPDATE_RELEASES_PAGE}/download/${tag}/${name}`;
        const size = asset.size;
        if (asset.browser_download_url !== url || typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) return [];
        return [{ name, browser_download_url: url, size }];
    });
    const apk = pickReleaseAsset(trustedAssets, 'apk');
    if (!apk) return null;

    return {
        version,
        tag,
        name: typeof payload.name === 'string' ? payload.name : '',
        pageUrl: `${APP_UPDATE_RELEASES_PAGE}/tag/${tag}`,
        notes: typeof payload.body === 'string' ? payload.body : '',
        publishedAt: typeof payload.published_at === 'string' ? payload.published_at : null,
        apk,
        aab: null,
    };
};

/** 把失败原因翻成人话。「检查失败」这三个字本身不足以让人判断该不该重试。 */
const describeFetchFailure = (error: unknown): string => {
    const message = error instanceof Error ? error.message : String(error);
    // GitHub API 未认证时 60 次/时/IP，超限回 403（二级限流是 403/429），国内也常直接不可达。
    // 这与「清单地址变了」是两回事：给用户的建议不同（等一会儿 / 直接去发布页）。
    if (/HTTP (403|429)/.test(message)) {
        return 'rate-limited';
    }
    if (/HTTP 404/.test(message)) {
    // 404 = 清单地址变了或没有已发布版本。
        return 'manifest-missing';
    }
    if (/timed out|AbortError/i.test(message)) {
        return 'timeout';
    }
    return message;
};

/** 原生桥取不到公开发布列表时，通过 WebView 重试。 */
const fetchUpdateReleases = async (signal?: AbortSignal): Promise<unknown> => {
    signal?.throwIfAborted();
    if (isNativeHttpAvailable()) {
        try {
            const text = await nativeGetText(APP_UPDATE_MANIFEST_URL, REQUEST_TIMEOUT_MS);
            signal?.throwIfAborted();
            return JSON.parse(text) as unknown;
        } catch {
            signal?.throwIfAborted();
        }
    }
    return fetchJsonWithRetry<unknown>(
        APP_UPDATE_MANIFEST_URL,
        { signal, cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } },
        { timeoutMs: REQUEST_TIMEOUT_MS },
    );
};

export const checkForAppUpdate = async (signal?: AbortSignal): Promise<AppUpdateCheckResult> => {
    const currentVersion = getCurrentAppVersion();
    try {
        const payload = await fetchUpdateReleases(signal);
        if (!Array.isArray(payload)) return { status: 'failed', currentVersion, message: 'empty-manifest' };

        const releases: unknown[] = payload;
        const release = releases.reduce<AppReleaseInfo | null>((latest, value) => {
            const item = toReleaseInfo(value);
            return item && (!latest || compareAppVersions(item.version, latest.version) > 0) ? item : latest;
        }, null);
        if (!release) return { status: 'failed', currentVersion, message: 'no-apk' };
        return compareAppVersions(release.version, currentVersion) > 0
            ? { status: 'update-available', currentVersion, release }
            : { status: 'up-to-date', currentVersion, release };
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw error;
        return { status: 'failed', currentVersion, message: describeFetchFailure(error) };
    }
};

// ---- 下载安装包 ----

/** 进度类型由原生桥那层定义（见 platform/foliaNative.ts），这里转出去，界面只认这一个入口。 */
export type { UpdateDownloadProgress };

export type UpdateDownloadOutcome = {
    /** 下载好的 APK 绝对路径，交给 installUpdateApk。 */
    path: string;
    bytes: number;
};

/** 监听下载进度，返回用来摘掉监听的 handle。 */
export const onUpdateDownloadProgress = (
    listener: (progress: UpdateDownloadProgress) => void,
): Promise<{ remove: () => Promise<void> }> => (
    watchUpdateDownloadProgress(listener)
);

/** 下载某个版本的安装包。文件名里带版本号，避免多个版本互相覆盖。 */
export const downloadUpdateApk = async (
    downloadUrl: string,
    version: string,
    expectedSize: number,
): Promise<UpdateDownloadOutcome> => {
    const fileName = `folia-sonnet-${version}.apk`;
    try {
        const result = await downloadUpdate({ url: downloadUrl, fileName, expectedSize });
        const path = typeof result?.path === 'string' ? result.path : '';
        if (!path) throw new Error('Update download returned no file path');
        return { path, bytes: Number(result?.bytes) || 0 };
    } catch (error) {
        throw new Error(describeDownloadFailure(error), { cause: error });
    }
};

/** 拉起系统安装器装下载好的包。 */
export const installUpdateApk = async (path: string): Promise<UpdateInstallOutcome> => {
    if (!path) throw new Error('no-file');
    try {
        const result = await installUpdate({ path });
        return { status: result?.status === 'permission-required' ? 'permission-required' : 'installing' };
    } catch (error) {
        throw new Error(describeDownloadFailure(error));
    }
};

export type UpdateInstallOutcome = {
    /**
   * `installing`：已经把包交给系统安装器，界面弹的是系统那张确认页。
   * `permission-required`：Android O+ 上「允许来自此来源的应用」还没开，已经跳了设置页 ——
   * 用户回来后再点一次「立即安装」即可，这点要在界面上说清楚。
   */
    status: 'installing' | 'permission-required';
};

/** 下载/安装失败的原因。和检查那边的错误码分开：成因不同，给用户的建议也不同。 */
const describeDownloadFailure = (error: unknown): string => {
    const message = error instanceof Error ? error.message : String(error);
    if (/timed out|AbortError/i.test(message)) return 'download-timeout';
    if (/HTTP 4(03|04)/.test(message)) return 'download-http-error';
    if (message.includes('Update package size mismatch')) return 'download-integrity';
    if (message.includes('Update package does not match app')) return 'download-incompatible';
    if (/ENOSPC|No space/i.test(message)) return 'download-no-space';
    if (/not shareable|FileProvider|Unable to save the update package/i.test(message)) return 'download-file-error';
    return 'download-failed';
};
