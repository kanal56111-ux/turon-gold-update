package uz.turongold.app;

// Yangi versiya APK'sini ilovaning o'zi yuklab, o'rnatish oynasini ochadi.
// Sabab: avval APK brauzerda (Brave/Chrome) yuklanardi. Brauzer APK uchun «Bu fayl xavfli bo'lishi mumkin —
// baribir yuklab olinsinmi?» deb so'raydi va javob berilmaguncha yuklashni 100% da «davom etyapti» holida ushlab
// turadi. Bu savol ilova ichidagi brauzer oynasida qolib ketgani uchun ko'pchilikda yuklash «qotib» qolardi.

import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstaller extends Plugin {

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url", "");
        if (!url.startsWith("https://")) { call.reject("Noto'g'ri manzil"); return; }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("papka yaratilmadi");
                File apk = new File(dir, "VideoraPro-update.apk");
                download(url, apk);
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".apkprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                JSObject ret = new JSObject(); ret.put("size", apk.length());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Yangilanishni yuklab bo'lmadi: " + e.getMessage());
            }
        }).start();
    }

    private void download(String url, File out) throws Exception {
        HttpURLConnection c = null;
        for (int hop = 0; hop < 6; hop++) {   // GitHub → objects.githubusercontent.com yo'naltirishi
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000); c.setReadTimeout(60000);
            c.setRequestProperty("User-Agent", "VideoraPro-Android");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) { url = new URL(new URL(url), c.getHeaderField("Location")).toString(); c.disconnect(); continue; }
            if (code != 200) throw new Exception("server javobi " + code);
            break;
        }
        long total = c.getContentLengthLong(), done = 0, lastPct = -1;
        try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(out)) {
            byte[] buf = new byte[1 << 16]; int n;
            while ((n = in.read(buf)) > 0) {
                o.write(buf, 0, n); done += n;
                long pct = total > 0 ? done * 100 / total : -1;
                if (pct != lastPct) { lastPct = pct; JSObject p = new JSObject(); p.put("pct", pct); p.put("done", done); p.put("total", total); notifyListeners("progress", p); }
            }
        } finally { c.disconnect(); }
        if (total > 0 && done != total) throw new Exception("fayl to'liq yuklanmadi");
    }
}
