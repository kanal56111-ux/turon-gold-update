package uz.turongold.app;

// Tayyor videoni telefon Galereyasiga saqlash (Movies/Videora Pro).
// Sabab: ilova videoni o'zining yopiq papkasiga (files/exports) yozardi — Galereya u yerni ko'rmaydi,
// «Ulashish» oynasida esa ko'p Android telefonlarda «Galereyaga saqlash» tugmasi yo'q.
// Android 10+ : MediaStore orqali (ruxsat so'ralmaydi). Android 9 va pastda: WRITE_EXTERNAL_STORAGE ruxsati + MediaScanner.

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "GallerySaver", permissions = {
    @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
})
public class GallerySaverPlugin extends Plugin {
    private static final String FOLDER = "Videora Pro";

    @PluginMethod
    public void saveVideo(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storageCallback");
            return;
        }
        run(call);
    }

    @PermissionCallback
    private void storageCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) run(call);
        else call.reject("Galereyaga saqlash uchun xotiraga ruxsat berilmadi");
    }

    private void run(final PluginCall call) {
        new Thread(() -> {
            try { call.resolve(save(call.getString("path", ""), call.getString("name", "turon-video.mp4"))); }
            catch (Exception e) { call.reject("Galereyaga saqlab bo'lmadi: " + e.getMessage()); }
        }).start();
    }

    private JSObject save(String path, String name) throws Exception {
        String p = path.startsWith("file://") ? Uri.parse(path).getPath() : path;
        File src = new File(p);
        if (!src.exists() || src.length() == 0) throw new Exception("video fayli topilmadi");
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Video.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
            v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/" + FOLDER);
            v.put(MediaStore.Video.Media.IS_PENDING, 1);
            Uri uri = cr.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (uri == null) throw new Exception("Galereya yozuvi yaratilmadi");
            try (InputStream in = new FileInputStream(src); OutputStream out = cr.openOutputStream(uri)) {
                if (out == null) throw new Exception("Galereyaga yozib bo'lmadi");
                copy(in, out);
            } catch (Exception e) { cr.delete(uri, null, null); throw e; }
            ContentValues done = new ContentValues();
            done.put(MediaStore.Video.Media.IS_PENDING, 0);
            cr.update(uri, done, null, null);
            ret.put("uri", uri.toString());
        } else {
            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), FOLDER);
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("papka yaratilmadi");
            File dst = new File(dir, name);
            try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(dst)) { copy(in, out); }
            MediaScannerConnection.scanFile(getContext(), new String[] { dst.getAbsolutePath() }, new String[] { "video/mp4" }, null);
            ret.put("uri", Uri.fromFile(dst).toString());
        }
        ret.put("folder", Environment.DIRECTORY_MOVIES + "/" + FOLDER);
        return ret;
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[1 << 16]; int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        out.flush();
    }
}
