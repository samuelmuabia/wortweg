package com.wortweg.app;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.MessageDigest;

@CapacitorPlugin(name = "AppSigning")
public class AppSigningPlugin extends Plugin {

    @PluginMethod
    public void getSigningInfo(PluginCall call) {
        String packageName = getContext().getPackageName();
        String sha1 = null;
        String sha256 = null;

        try {
            PackageManager pm = getContext().getPackageManager();
            Signature[] signatures = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo signingInfo = info.signingInfo;
                if (signingInfo != null) {
                    signatures = signingInfo.hasMultipleSigners()
                        ? signingInfo.getApkContentsSigners()
                        : signingInfo.getSigningCertificateHistory();
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES);
                @SuppressWarnings("deprecation")
                Signature[] legacySignatures = info.signatures;
                signatures = legacySignatures;
            }

            if (signatures != null && signatures.length > 0) {
                byte[] certBytes = signatures[0].toByteArray();
                sha1 = digestHex(certBytes, "SHA-1");
                sha256 = digestHex(certBytes, "SHA-256");
            }
        } catch (Exception e) {
            call.reject("Could not read APK signing certificate: " + e.getMessage());
            return;
        }

        JSObject ret = new JSObject();
        ret.put("packageName", packageName);
        ret.put("sha1", sha1);
        ret.put("sha256", sha256);
        call.resolve(ret);
    }

    private static String digestHex(byte[] data, String algorithm) throws Exception {
        byte[] digest = MessageDigest.getInstance(algorithm).digest(data);
        StringBuilder sb = new StringBuilder(digest.length * 3);
        for (int i = 0; i < digest.length; i++) {
            if (i > 0) sb.append(':');
            sb.append(String.format("%02X", digest[i] & 0xff));
        }
        return sb.toString();
    }
}
