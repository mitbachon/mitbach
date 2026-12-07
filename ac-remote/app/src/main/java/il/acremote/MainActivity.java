package il.acremote;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.ConsumerIrManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** A remote control for Amcor air conditioners, using the phone's IR blaster. */
public class MainActivity extends Activity {

    private static final int BG = Color.parseColor("#0F172A");
    private static final int CARD = Color.parseColor("#1E293B");
    private static final int CHIP = Color.parseColor("#334155");
    private static final int ACCENT = Color.parseColor("#38BDF8");
    private static final int HEAT = Color.parseColor("#FB923C");
    private static final int GREEN = Color.parseColor("#22C55E");
    private static final int RED = Color.parseColor("#EF4444");
    private static final int TEXT = Color.parseColor("#F1F5F9");
    private static final int MUTED = Color.parseColor("#94A3B8");

    private static final String[] MODE_NAMES = {"קירור ❄", "חימום ☀", "מאוורר", "ייבוש", "אוטומטי"};
    private static final String[] FAN_NAMES = {"אוטו", "1", "2", "3"};
    private static final String[] PROTO_NAMES = {"אמקור", "Coolix", "Gree"};
    private static final String[] PROTO_HINTS = {
        "שלט אמקור TAC-444 / TAC-495 (ברירת מחדל)",
        "מזגנים שמיוצרים ע\"י מידאה ותואמים",
        "מזגנים שמיוצרים ע\"י גרי ותואמים"
    };

    private ConsumerIrManager ir;
    private SharedPreferences prefs;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService sender = Executors.newSingleThreadExecutor();
    private final Runnable debouncedSend = this::sendState;

    private boolean power;
    private int temp;
    private int mode;
    private int fan;
    private int protocol;

    private TextView tempView;
    private TextView powerView;
    private TextView statusView;
    private final List<Button> modeButtons = new ArrayList<>();
    private final List<Button> fanButtons = new ArrayList<>();
    private final List<Button> protoButtons = new ArrayList<>();
    private TextView protoHint;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        ir = (ConsumerIrManager) getSystemService(Context.CONSUMER_IR_SERVICE);
        prefs = getSharedPreferences("ac", MODE_PRIVATE);
        power = prefs.getBoolean("power", false);
        protocol = prefs.getInt("protocol", IrProtocols.PROTO_AMCOR);
        temp = prefs.getInt("temp", 24);
        mode = prefs.getInt("mode", IrProtocols.MODE_COOL);
        fan = prefs.getInt("fan", IrProtocols.FAN_AUTO);

        setContentView(buildUi());
        refresh();

        if (ir == null || !ir.hasIrEmitter()) {
            setStatus("⚠ לא נמצא משדר אינפרא-אדום בטלפון הזה", RED);
        } else {
            setStatus("כוונו את הטלפון אל המזגן", MUTED);
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        sender.shutdown();
    }

    // ------------------------------------------------------------------ UI

    private View buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.setPadding(dp(20), dp(28), dp(20), dp(28));
        scroll.addView(root, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView title = text("השלט של המזגן", 22, TEXT, true);
        root.addView(title);
        TextView sub = text("אמקור · שליטה דרך משדר ה-IR של הטלפון", 14, MUTED, false);
        sub.setPadding(0, dp(2), 0, dp(18));
        root.addView(sub);

        // Temperature card.
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(16), dp(20), dp(16), dp(20));
        card.setBackground(round(CARD, 28));
        root.addView(card, matchWrap());

        powerView = text("", 15, MUTED, true);
        powerView.setGravity(Gravity.CENTER);
        card.addView(powerView);

        LinearLayout tempRow = new LinearLayout(this);
        tempRow.setOrientation(LinearLayout.HORIZONTAL);
        tempRow.setGravity(Gravity.CENTER);
        tempRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        card.addView(tempRow, matchWrap());

        Button minus = roundButton("−", CHIP);
        minus.setOnClickListener(v -> changeTemp(-1, v));
        tempRow.addView(minus, new LinearLayout.LayoutParams(dp(76), dp(76)));

        tempView = text("", 84, TEXT, true);
        tempView.setGravity(Gravity.CENTER);
        tempView.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        tempRow.addView(tempView, tp);

        Button plus = roundButton("+", CHIP);
        plus.setOnClickListener(v -> changeTemp(1, v));
        tempRow.addView(plus, new LinearLayout.LayoutParams(dp(76), dp(76)));

        // Power buttons.
        LinearLayout powerRow = row();
        powerRow.setPadding(0, dp(16), 0, 0);
        Button on = pill("הפעלה", GREEN);
        on.setOnClickListener(v -> setPower(true, v));
        Button off = pill("כיבוי", RED);
        off.setOnClickListener(v -> setPower(false, v));
        powerRow.addView(on, weighted(8));
        powerRow.addView(off, weighted(8));
        root.addView(powerRow, matchWrap());

        root.addView(section("מצב"));
        LinearLayout modeRow1 = row();
        LinearLayout modeRow2 = row();
        for (int i = 0; i < MODE_NAMES.length; i++) {
            final int m = i;
            Button b = chip(MODE_NAMES[i]);
            b.setOnClickListener(v -> { mode = m; changed(v); });
            modeButtons.add(b);
            (i < 3 ? modeRow1 : modeRow2).addView(b, weighted(6));
        }
        root.addView(modeRow1, matchWrap());
        root.addView(modeRow2, matchWrap());

        root.addView(section("מהירות מאוורר"));
        LinearLayout fanRow = row();
        for (int i = 0; i < FAN_NAMES.length; i++) {
            final int f = i;
            Button b = chip(FAN_NAMES[i]);
            b.setOnClickListener(v -> { fan = f; changed(v); });
            fanButtons.add(b);
            fanRow.addView(b, weighted(6));
        }
        root.addView(fanRow, matchWrap());

        statusView = text("", 15, MUTED, false);
        statusView.setGravity(Gravity.CENTER);
        statusView.setPadding(0, dp(22), 0, dp(6));
        root.addView(statusView, matchWrap());

        // Protocol selection.
        root.addView(section("סוג השלט"));
        LinearLayout protoRow = row();
        for (int i = 0; i < PROTO_NAMES.length; i++) {
            final int p = i;
            Button b = chip(PROTO_NAMES[i]);
            b.setOnClickListener(v -> {
                protocol = p;
                temp = IrProtocols.clamp(temp, IrProtocols.minTemp(p), IrProtocols.maxTemp(p));
                save();
                refresh();
                v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                setStatus("נבחר: " + PROTO_NAMES[p] + " — לחצו הפעלה כדי לבדוק", MUTED);
            });
            protoButtons.add(b);
            protoRow.addView(b, weighted(6));
        }
        root.addView(protoRow, matchWrap());
        protoHint = text("", 13, MUTED, false);
        protoHint.setPadding(dp(4), dp(6), dp(4), 0);
        root.addView(protoHint);

        TextView help = text("אם המזגן לא מגיב: התקרבו עד 3 מטר, כוונו את החלק העליון של הטלפון "
                + "אל המזגן ולחצו \"הפעלה\". אם עדיין אין תגובה — נסו סוג שלט אחר.",
                13, MUTED, false);
        help.setPadding(dp(4), dp(14), dp(4), 0);
        root.addView(help);

        return scroll;
    }

    private void refresh() {
        tempView.setText(temp + "°");
        if (power) {
            powerView.setText("● פועל");
            powerView.setTextColor(GREEN);
        } else {
            powerView.setText("○ כבוי");
            powerView.setTextColor(MUTED);
        }
        int accent = mode == IrProtocols.MODE_HEAT ? HEAT : ACCENT;
        for (int i = 0; i < modeButtons.size(); i++) select(modeButtons.get(i), i == mode, accent);
        for (int i = 0; i < fanButtons.size(); i++) select(fanButtons.get(i), i == fan, accent);
        for (int i = 0; i < protoButtons.size(); i++) select(protoButtons.get(i), i == protocol, accent);
        protoHint.setText(PROTO_HINTS[protocol]);
    }

    // --------------------------------------------------------------- Actions

    private void changeTemp(int delta, View v) {
        int lo = IrProtocols.minTemp(protocol);
        int hi = IrProtocols.maxTemp(protocol);
        int next = IrProtocols.clamp(temp + delta, lo, hi);
        if (next == temp) {
            setStatus(delta > 0 ? "המקסימום הוא " + hi + "°" : "המינימום הוא " + lo + "°", MUTED);
            return;
        }
        temp = next;
        changed(v);
    }

    /** A setting changed: update the screen and send if the A/C is on. */
    private void changed(View v) {
        v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        save();
        refresh();
        handler.removeCallbacks(debouncedSend);
        if (power) {
            setStatus("שולח…", MUTED);
            handler.postDelayed(debouncedSend, 350);
        } else {
            setStatus("המזגן כבוי — לחצו \"הפעלה\" כדי לשלוח", MUTED);
        }
    }

    private void setPower(boolean on, View v) {
        v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        handler.removeCallbacks(debouncedSend);
        power = on;
        save();
        refresh();
        sendState();
    }

    private void sendState() {
        if (ir == null || !ir.hasIrEmitter()) {
            setStatus("⚠ לא נמצא משדר אינפרא-אדום בטלפון הזה", RED);
            return;
        }
        final int[] pattern = IrProtocols.build(protocol, power, mode, fan, temp).toPattern();
        final String done = power
                ? "✓ נשלח: " + temp + "° · " + MODE_NAMES[mode]
                : "✓ נשלח: כיבוי";
        setStatus("שולח…", MUTED);
        sender.execute(() -> {
            String msg;
            int color;
            try {
                ir.transmit(IrProtocols.CARRIER_HZ, pattern);
                msg = done;
                color = GREEN;
            } catch (RuntimeException e) {
                msg = "⚠ השליחה נכשלה: " + e.getMessage();
                color = RED;
            }
            final String m = msg;
            final int c = color;
            handler.post(() -> setStatus(m, c));
        });
    }

    private void save() {
        prefs.edit()
                .putBoolean("power", power)
                .putInt("temp", temp)
                .putInt("mode", mode)
                .putInt("fan", fan)
                .putInt("protocol", protocol)
                .apply();
    }

    private void setStatus(String s, int color) {
        statusView.setText(s);
        statusView.setTextColor(color);
    }

    // --------------------------------------------------------------- Helpers

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable round(int color, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView section(String s) {
        TextView t = text(s, 14, MUTED, true);
        t.setPadding(dp(4), dp(22), dp(4), dp(8));
        return t;
    }

    private LinearLayout row() {
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        return r;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private LinearLayout.LayoutParams weighted(int marginDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(54), 1);
        lp.setMargins(dp(marginDp / 2), dp(marginDp / 2), dp(marginDp / 2), dp(marginDp / 2));
        return lp;
    }

    private Button baseButton(String label, int color, int radiusDp) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(TEXT);
        b.setBackground(round(color, radiusDp));
        b.setStateListAnimator(null);
        b.setPadding(0, 0, 0, 0);
        return b;
    }

    private Button roundButton(String label, int color) {
        Button b = baseButton(label, color, 38);
        b.setTextSize(34);
        return b;
    }

    private Button pill(String label, int color) {
        Button b = baseButton(label, color, 18);
        b.setTextSize(19);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        return b;
    }

    private Button chip(String label) {
        Button b = baseButton(label, CHIP, 16);
        b.setTextSize(16);
        return b;
    }

    private void select(Button b, boolean selected, int accent) {
        b.setBackground(round(selected ? accent : CHIP, 16));
        b.setTextColor(selected ? BG : TEXT);
        b.setTypeface(selected ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
    }
}
