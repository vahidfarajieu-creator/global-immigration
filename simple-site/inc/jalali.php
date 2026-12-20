<?php
// Gregorian to Jalali (Persian) date conversion, used for the appointment email.
function jalali_from_gregorian(int $gy, int $gm, int $gd): array {
    $div = fn($a, $b) => intdiv($a, $b);
    $mod = fn($a, $b) => $a - intdiv($a, $b) * $b;
    $g2d = function ($y, $m, $d) use ($div, $mod) {
        $r = $div(($y + $div($m - 8, 6) + 100100) * 1461, 4) + $div(153 * $mod($m + 9, 12) + 2, 5) + $d - 34840408;
        return $r - $div($div($y + 100100 + $div($m - 8, 6), 100) * 3, 4) + 752;
    };
    $breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
    $cal = function ($jy) use ($breaks, $div, $mod) {
        $leapJ = -14; $jp = $breaks[0]; $jump = 0;
        for ($i = 1; $i < count($breaks); $i++) { $jm = $breaks[$i]; $jump = $jm - $jp; if ($jy < $jm) break; $leapJ += $div($jump, 33) * 8 + $div($mod($jump, 33), 4); $jp = $jm; }
        $n = $jy - $jp; $leapJ += $div($n, 33) * 8 + $div($mod($n, 33) + 3, 4);
        if ($mod($jump, 33) === 4 && $jump - $n === 4) $leapJ++;
        $gy = $jy + 621; $leapG = $div($gy, 4) - $div(($div($gy, 100) + 1) * 3, 4) - 150;
        if ($jump - $n < 6) $n = $n - $jump + $div($jump + 4, 33) * 33;
        $leap = $mod($mod($n + 1, 33) - 1, 4); if ($leap === -1) $leap = 4;
        return [$leap, $gy, 20 + $leapJ - $leapG];
    };
    $jdn = $g2d($gy, $gm, $gd);
    $jy = $gy - 621; [$leap, $cgy, $march] = $cal($jy);
    $k = $jdn - $g2d($cgy, 3, $march);
    if ($k >= 0) {
        if ($k <= 185) return [$jy, 1 + $div($k, 31), $mod($k, 31) + 1, $jdn];
        $k -= 186;
    } else { $jy--; $k += 179; if ($leap === 1) $k++; }
    return [$jy, 7 + $div($k, 30), $mod($k, 30) + 1, $jdn];
}
function jalali_label(string $iso): string {
    [$y, $m, $d] = array_map('intval', explode('-', $iso));
    [$jy, $jm, $jd, $jdn] = jalali_from_gregorian($y, $m, $d);
    $months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    $week = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
    $fa = fn($n) => strtr((string) $n, ['0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹']);
    return $week[($jdn + 2) % 7] . ' ' . $fa($jd) . ' ' . $months[$jm - 1] . ' ' . $fa($jy);
}
