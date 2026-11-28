// Danh sách mẫu. Thêm mẫu mới = thêm một đối tượng vào MODELS.
//
// params (đơn vị: mét):
//   kind     'swing' cổng 2 cánh | 'slide' cổng lùa | 'fence' rào | 'rail' lan can | 'balcony' lan can ban công
//            | 'pergola' mái che khung kèo | 'swingseat' xích đu | 'hammock' khung võng (dựng trong js/pano/extras.js)
//   w, h     rộng, cao (không tính đầu thanh)
//   panels   số tấm (rào / lan can)
//   bars     { dir:'v'|'h'|'grid', spacing, size }   thanh đứng / ngang / ô vuông
//   finial   'spear' | 'ball' | 'flower' | 'none'   đầu thanh
//   ornament 'scroll' | 'circle' | 'none'           hoa văn uốn
//   cnc      null | 'leaf' | 'geo' | 'wave'         tấm CNC cắt laser (thay cho thanh)

export const CATEGORIES = [
  { id: 'cong-phoi', ten: 'Cổng phối hoa văn' },
  { id: 'cong-pano', ten: 'Cổng pano' },
  { id: 'cong-4-canh', ten: 'Cổng 4 cánh' },
  { id: 'cong-lua', ten: 'Cổng lùa' },
  { id: 'rao-sat', ten: 'Hàng rào sắt' },
  { id: 'lan-can', ten: 'Lan can' },
  { id: 'mai-che', ten: 'Mái che khung kèo' },
  { id: 'ghe-vong', ten: 'Xích đu – ghế võng' },
];

// Nhóm cấp 1 trong bộ lọc: Cổng / Hàng rào / Lan can. Nhóm "Cổng" có thêm bộ lọc kiểu cổng (CATEGORIES).
export const GROUPS = [
  { id: 'cong', ten: 'Cổng', loai: ['cong-phoi', 'cong-pano', 'cong-4-canh', 'cong-lua'] },
  { id: 'rao-sat', ten: 'Hàng rào', loai: ['rao-sat'] },
  { id: 'lan-can', ten: 'Lan can', loai: ['lan-can'] },
  { id: 'mai-che', ten: 'Mái che', loai: ['mai-che'] },
  { id: 'ghe-vong', ten: 'Xích đu – võng', loai: ['ghe-vong'] },
];
export const groupOf = (loai) => GROUPS.find((g) => g.loai.includes(loai))?.id;

export const STYLES = [
  { id: 'co-dien', ten: 'Cổ điển' },
  { id: 'hien-dai', ten: 'Hiện đại' },
  { id: 'cnc', ten: 'CNC' },
];

export const COLORS = [
  { id: 'ghi-sam', ten: 'Ghi sẫm', hex: '#424a4d' },
  { id: 'den-nham', ten: 'Đen nhám', hex: '#1f2022' },
  { id: 'vang-dong', ten: 'Vàng đồng', hex: '#b08a3e' },
  { id: 'trang', ten: 'Trắng', hex: '#ecebe6' },
  { id: 'xam-ghi', ten: 'Xám ghi', hex: '#6c7075' },
  { id: 'nau-dong', ten: 'Nâu đồng', hex: '#5a3a26' },
];

// Ô trong cánh cho hệ chia ô (infill: 'layout'). Cánh: x = 0 phía bản lề, x = 1 phía giữa cổng.
const BARS = { type: 'bars-v' };
const sen = { type: 'motif', motif: 'sen', slots: true };
const seeThrough = (motif, extra = {}) => ({ type: 'motif', motif, panel: 'paint', backing: false, ...extra });

const phoi = (id, ten, phongCach, w, h, layout, leaf, extra, moTa, vatLieu, mau, noiBat = false) => ({
  id,
  ten,
  loai: 'cong-phoi',
  phongCach,
  trang: 'pano',
  kichThuoc: `Rộng ${w.toFixed(2).replace('.', ',')} m × Cao ${h.toFixed(2).replace('.', ',')} m`,
  vatLieu,
  moTa,
  mauMacDinh: mau,
  noiBat,
  params: { kind: 'pano', layout, w, h, infill: 'layout', leaf, ...extra },
});

export const MODELS = [
  // ---------- Cổng phối hoa văn (hệ chia ô; trang chi tiết: pano.html) ----------
  phoi('phoi-sen-4-canh', 'Cổng 4 cánh phối lam · hoa sen CNC', 'cnc', 3.8, 2.4, 'fold4',
    { cols: [{ w: 0.4, fill: BARS }, { w: 0.6, fill: sen }] },
    { handle: 'inox', panelColor: '#e9ebe9' },
    'Mỗi cánh một ô lam đứng thoáng và một ô hoa sen cắt CNC xuyên tấm màu sáng, nhìn thấy hoa văn cả mặt ngoài lẫn mặt trong. Hai cánh giữa có tay nắm inox dài.',
    'Khung hộp 55×55, lam 22×24, tấm CNC 3 mm cắt xuyên', 'ghi-sam', true),
  phoi('phoi-sen-2-canh', 'Cổng 2 cánh nhà phố · hoa sen CNC', 'cnc', 3.0, 2.2, 'swing2',
    { cols: [{ w: 0.32, fill: BARS }, { w: 0.68, fill: sen }] },
    { handle: 'inox', panelColor: '#e9ebe9' },
    'Bản 2 cánh cho mặt tiền nhà phố: ô lam đứng sát bản lề, ô hoa sen lớn ở giữa, tay nắm inox dài.',
    'Khung hộp 55×55, lam 22×24, tấm CNC 3 mm cắt xuyên', 'den-nham'),
  phoi('phoi-mai-4-canh', 'Cổng 4 cánh hoa mai CNC · tay nắm đồng', 'cnc', 3.8, 2.3, 'fold4',
    { cols: [{ w: 0.62, fill: { type: 'motif', motif: 'mai', slots: true } }, { w: 0.38, fill: BARS }] },
    { handle: 'dong', panelColor: '#efe7d6' },
    'Cành mai uốn lượn trên nền tấm màu kem, đặt phía bản lề; phía giữa là lam đứng thoáng. Tay nắm màu đồng hợp không khí ấm áp.',
    'Khung hộp 55×55, tấm CNC màu kem cắt xuyên, tay nắm đồng', 'den-nham'),
  phoi('phoi-tre-4-canh', 'Cổng 4 cánh cây tre CNC · lam gỗ', 'cnc', 3.6, 2.2, 'fold4',
    { cols: [{ w: 0.36, fill: { type: 'slats-v', color: 'go' } }, { w: 0.64, fill: { type: 'motif', motif: 'tre' } }] },
    { handle: 'inox', panelColor: '#e8e2d2' },
    'Ô lam đứng vân gỗ phối với tấm CNC rặng tre, mang chất Á Đông nhưng vẫn gọn gàng hiện đại.',
    'Khung hộp 55×55, lam nhôm vân gỗ 75 mm, tấm CNC cắt xuyên', 'nau-dong'),
  phoi('phoi-kin-o-la', 'Cổng 2 cánh kín · ô CNC cành lá · khóa điện tử', 'hien-dai', 3.2, 2.2, 'swing2',
    { rows: [{ h: 0.2, fill: { type: 'solid' } }, { h: 0.6, cols: [{ w: 0.2, fill: { type: 'solid' } }, { w: 0.6, fill: seeThrough('la') }, { w: 0.2, fill: { type: 'solid' } }] }, { h: 0.2, fill: { type: 'solid' } }] },
    { lock: 'smart' },
    'Tấm thép kín, giữa mỗi cánh một ô cành lá cắt CNC xuyên sáng. Khóa điện tử bàn phím số ở mặt ngoài.',
    'Khung hộp 55×55, tấm 3 mm, ô CNC xuyên sáng', 'ghi-sam'),
  phoi('phoi-la-goc-dong', 'Cổng 2 cánh kín · lá góc CNC · tay nắm đồng', 'cnc', 3.2, 2.3, 'swing2',
    { rows: [{ h: 0.27, fill: seeThrough('la', { corner: 'bl' }) }, { h: 0.46, fill: { type: 'solid' } }, { h: 0.27, fill: seeThrough('la', { corner: 'tl' }) }] },
    { handle: 'dong' },
    'Cụm lá và hoa cắt CNC xuyên sáng ở góc trên và góc dưới mỗi cánh, phần giữa kín. Tay nắm dài màu đồng.',
    'Khung hộp 55×55, tấm 3 mm cắt CNC', 'den-nham'),
  phoi('phoi-go-ngang-lo-vuong', 'Cổng 2 cánh lam gỗ ngang · dải lỗ vuông', 'hien-dai', 3.4, 2.0, 'swing2',
    { cols: [{ w: 0.72, fill: { type: 'slats-h', color: 'go', size: 0.085, gap: 0.012 } }, { w: 0.28, fill: { type: 'perf' } }] },
    { handle: 'inox' },
    'Lam ngang vân gỗ bản lớn, khe hẹp; sát giữa cổng là dải tấm đục lỗ vuông và tay nắm inox.',
    'Khung hộp 55×55, lam vân gỗ 85 mm, tấm đục lỗ 3 mm', 'ghi-sam'),
  phoi('phoi-lam-ngang-day-hoa', 'Cổng 4 cánh lam ngang · dải dây hoa CNC', 'hien-dai', 3.8, 2.2, 'fold4',
    { rows: [{ h: 0.66, fill: { type: 'slats-h', size: 0.05, gap: 0.022 } }, { h: 0.34, fill: seeThrough('day-hoa') }] },
    { lock: 'smart' },
    'Thân cổng lam ngang thoáng, phía trên là dải dây hoa cắt CNC xuyên sáng chạy liền 4 cánh. Khóa điện tử.',
    'Khung hộp 55×55, lam 50×20, tấm CNC 3 mm', 'den-nham'),
  phoi('phoi-soc-dung-dai-trang', 'Cổng 2 cánh sọc đứng · dải lam trắng', 'hien-dai', 3.4, 2.2, 'swing2',
    { rows: [{ h: 0.78, fill: { type: 'ribs-v', spacing: 0.06 } }, { h: 0.22, fill: { type: 'slats-h', color: 'trang', size: 0.035, gap: 0.025 } }] },
    { lock: 'smart' },
    'Mặt kín chạy gân sọc đứng, dải lam ngang màu trắng phía trên tạo điểm nhấn. Khóa điện tử bàn phím.',
    'Khung hộp 55×55, tấm 3 mm, gân 28×12, lam trắng 35 mm', 'xam-ghi'),
  phoi('phoi-hinh-hoc', 'Cổng 4 cánh hình học CNC · chân lam ngang', 'cnc', 3.6, 2.2, 'fold4',
    { rows: [{ h: 0.25, fill: { type: 'slats-h', size: 0.045, gap: 0.025 } }, { h: 0.75, fill: seeThrough('hinh-hoc') }] },
    { handle: 'inox' },
    'Ô tam giác và hình thoi lồng nhau cắt CNC xuyên sáng, phần chân là lam ngang. Phong cách hình học mạnh.',
    'Khung hộp 55×55, tấm CNC 3 mm, lam 45×20', 'den-nham'),
  phoi('phoi-op-dong-cnc', 'Cổng 2 cánh ốp màu đồng · dải CNC', 'hien-dai', 3.2, 2.2, 'swing2',
    { cols: [{ w: 0.34, fill: seeThrough('la') }, { w: 0.66, fill: { type: 'accent', color: 'dong' } }] },
    { handle: 'inox' },
    'Mảng ốp màu đồng lớn ở giữa, dải cành lá cắt CNC phía bản lề, tay nắm inox dài. Sang và nổi bật.',
    'Khung hộp 55×55, tấm ốp màu đồng, tấm CNC 3 mm', 'ghi-sam'),
  phoi('phoi-chu-v-go', 'Cổng 4 cánh sóng chữ V · lam gỗ', 'hien-dai', 3.8, 2.3, 'fold4',
    { cols: [{ w: 0.3, fill: { type: 'slats-v', color: 'go', size: 0.07, gap: 0.006 } }, { w: 0.7, fill: { type: 'motif', motif: 'chevron' } }] },
    { handle: 'dong', panelColor: '#e9ebe9' },
    'Dải lam gỗ đứng phối tấm CNC sóng chữ V cắt xuyên, tay nắm đồng. Đường nét trẻ trung.',
    'Khung hộp 55×55, lam vân gỗ 70 mm, tấm CNC cắt xuyên', 'ghi-sam'),
  phoi('phoi-go-ngang', 'Cổng 2 cánh lam gỗ ngang', 'hien-dai', 3.2, 2.0, 'swing2',
    { cols: [{ w: 1, fill: { type: 'slats-h', color: 'go', size: 0.1, gap: 0.015 } }] },
    { handle: 'inox' },
    'Toàn bộ lam ngang vân gỗ bản 100 mm trong khung thép sẫm, ấm và tối giản.',
    'Khung hộp 55×55, lam vân gỗ 100 mm', 'den-nham'),
  phoi('phoi-lam-ngang-trang', 'Cổng 2 cánh lam ngang trắng · khóa điện tử', 'hien-dai', 3.2, 2.1, 'swing2',
    { cols: [{ w: 1, fill: { type: 'slats-h', color: 'trang', size: 0.12, gap: 0.03 } }] },
    { lock: 'smart' },
    'Lam ngang bản lớn màu trắng trên khung đen, tương phản mạnh, khóa điện tử bàn phím.',
    'Khung hộp 55×55, lam trắng 120 mm', 'den-nham'),

  // ---------- Cổng pano (trang chi tiết riêng: pano.html) ----------
  // params.kind = 'pano': layout 'fold4' (4 cánh gập đôi) | 'swing2' (2 cánh mở quay),
  // infill 'slats-v' (lam đứng + lỗ tròn) | 'cnc' (ô hoa văn CNC) | 'slats-h' (gân sọc ngang)
  {
    id: 'pano-4-canh-lam-dung',
    ten: 'Cổng pano 4 cánh gập · lam đứng',
    loai: 'cong-pano',
    phongCach: 'hien-dai',
    trang: 'pano',
    kichThuoc: 'Rộng 3,74 m × Cao 2,30 m',
    vatLieu: 'Khung hộp 55×55, tấm thép 3 mm, lam 26 mm',
    moTa: 'Pano thép kín, ô trang trí 4 lam đứng có viền nổi hai mặt, hai cụm lỗ tròn. Bốn cánh gập đôi vào trong sân, chốt ngang mặt trong và chốt nền.',
    mauMacDinh: 'ghi-sam',
    noiBat: false,
    params: { kind: 'pano', layout: 'fold4', w: 3.74, h: 2.3, infill: 'slats-v' },
  },
  {
    id: 'pano-4-canh-cnc',
    ten: 'Cổng pano 4 cánh gập · ô CNC',
    loai: 'cong-pano',
    phongCach: 'cnc',
    trang: 'pano',
    kichThuoc: 'Rộng 4,00 m × Cao 2,20 m',
    vatLieu: 'Khung hộp 55×55, tấm thép 3 mm cắt CNC',
    moTa: 'Mỗi cánh có ô hoa văn lá cắt CNC xuyên tấm, viền nổi hai mặt. Kín đáo mà vẫn lọt sáng; gập đôi vào sân.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'pano', layout: 'fold4', w: 4.0, h: 2.2, infill: 'cnc' },
  },
  {
    id: 'pano-4-canh-soc-ngang',
    ten: 'Cổng pano 4 cánh gập · sọc ngang',
    loai: 'cong-pano',
    phongCach: 'hien-dai',
    trang: 'pano',
    kichThuoc: 'Rộng 3,60 m × Cao 2,10 m',
    vatLieu: 'Khung hộp 55×55, tấm thép 3 mm, gân 28×12',
    moTa: 'Mặt ngoài chạy gân sọc ngang đều, hàn hai đầu lên tấm kín. Đường nét hiện đại, che chắn hoàn toàn.',
    mauMacDinh: 'nau-dong',
    noiBat: false,
    params: { kind: 'pano', layout: 'fold4', w: 3.6, h: 2.1, infill: 'slats-h' },
  },
  {
    id: 'pano-2-canh-nha-pho',
    ten: 'Cổng pano 2 cánh nhà phố',
    loai: 'cong-pano',
    phongCach: 'hien-dai',
    trang: 'pano',
    kichThuoc: 'Rộng 3,00 m × Cao 2,10 m',
    vatLieu: 'Khung hộp 55×55, tấm thép 3 mm, lam 26 mm',
    moTa: 'Hai cánh lớn mở quay vào trong sân, hợp mặt tiền nhà phố. Ô lam đứng, lỗ tròn trang trí, chốt ngang và chốt nền.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'pano', layout: 'swing2', w: 3.0, h: 2.1, infill: 'slats-v' },
  },

  // ---------- Cổng 4 cánh ----------
  {
    id: 'cong-4-canh-mui-giao',
    ten: 'Cổng 4 cánh mũi giáo cổ điển',
    loai: 'cong-4-canh',
    phongCach: 'co-dien',
    kichThuoc: 'Rộng 3,6 m × Cao 1,8 m',
    vatLieu: 'Sắt hộp 40×40, thanh đặc 20×20',
    moTa: 'Thanh đứng đều nhau, đầu mũi giáo sắc nét. Kiểu cổng truyền thống, bền và dễ hợp với nhiều kiểu nhà.',
    mauMacDinh: 'den-nham',
    noiBat: true,
    params: { kind: 'swing', leaves: 4, w: 3.6, h: 1.8, bars: { dir: 'v', spacing: 0.13 }, finial: 'spear', ornament: 'none', cnc: null },
  },
  {
    id: 'cong-4-canh-hoa-van',
    ten: 'Cổng 4 cánh hoa văn uốn',
    loai: 'cong-4-canh',
    phongCach: 'co-dien',
    kichThuoc: 'Rộng 3,8 m × Cao 1,9 m',
    vatLieu: 'Sắt hộp 40×40, sắt đặc uốn tay',
    moTa: 'Hoa văn xoắn uốn mềm mại ở phần trên và dưới cánh, đầu thanh hình hoa. Hợp biệt thự, nhà phố kiểu cổ điển.',
    mauMacDinh: 'vang-dong',
    noiBat: false, // đang là mẫu ở banner trang chủ
    params: { kind: 'swing', leaves: 4, w: 3.8, h: 1.9, bars: { dir: 'v', spacing: 0.17 }, finial: 'flower', ornament: 'scroll', cnc: null },
  },
  {
    id: 'cong-4-canh-thanh-ngang',
    ten: 'Cổng 4 cánh hiện đại thanh ngang',
    loai: 'cong-4-canh',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 3,6 m × Cao 1,8 m',
    vatLieu: 'Sắt hộp 30×60, thanh ngang 20×40',
    moTa: 'Các thanh ngang song song, tối giản và gọn gàng. Thoáng nhìn nhưng vẫn kín đáo, hợp nhà phố hiện đại.',
    mauMacDinh: 'xam-ghi',
    noiBat: false,
    params: { kind: 'swing', leaves: 4, w: 3.6, h: 1.8, bars: { dir: 'h', spacing: 0.14, size: 0.03 }, finial: 'none', ornament: 'none', cnc: null },
  },

  // ---------- Lan can ban công (dựng bối cảnh ban công + tường nhà) ----------
  {
    id: 'lan-can-ban-cong-thanh-dung',
    ten: 'Lan can ban công thanh đứng · tay vịn bản rộng',
    loai: 'lan-can',
    phongCach: 'hien-dai',
    kichThuoc: 'Dài 4,2 m × Cao 1,1 m (chỉnh theo ban công)',
    vatLieu: 'Trụ hộp 70×70, tay vịn bản 110×40, song vuông 22×22, thanh đáy 45×45',
    moTa: 'Trụ cách 1,4 m, song đứng vuông đều đặn, tay vịn bản rộng thoải tay. Gọn, thoáng và hợp nhà phố hiện đại.',
    mauMacDinh: 'den-nham',
    noiBat: true,
    params: { kind: 'balcony', w: 4.2, h: 1.1, bars: 'v', spacing: 0.11 },
  },
  {
    id: 'lan-can-ban-cong-thanh-ngang',
    ten: 'Lan can ban công thanh ngang',
    loai: 'lan-can',
    phongCach: 'hien-dai',
    kichThuoc: 'Dài 4,2 m × Cao 1,1 m (chỉnh theo ban công)',
    vatLieu: 'Trụ hộp 70×70, tay vịn bản 110×40, thanh ngang 28×28',
    moTa: 'Năm thanh ngang chạy suốt giữa các trụ, đường nét thẳng và nhẹ. Lưu ý: thanh ngang dễ leo, cân nhắc với nhà có trẻ nhỏ.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'balcony', w: 4.2, h: 1.1, bars: 'h' },
  },

  // ---------- Mái che khung kèo ----------
  {
    id: 'mai-che-khung-keo-4-tru',
    ten: 'Mái che khung kèo thép · tấm lợp poly',
    loai: 'mai-che',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 4,4 m × Sâu 3,2 m × Cao 2,7 m',
    vatLieu: 'Trụ hộp 110×110, xà 180×100, kèo 55×100, tấm lợp polycarbonate trong mờ',
    moTa: 'Bốn trụ thép, mái dốc nhẹ ra phía trước, kèo đặt cách 0,55 m. Tấm lợp lọt sáng, kèm đèn thả và bộ bàn ghế để hình dung không gian.',
    mauMacDinh: 'den-nham',
    noiBat: true,
    params: { kind: 'pergola', w: 4.4, d: 3.2, h: 2.7, rise: 0.3, roof: 'poly' },
  },
  {
    id: 'mai-che-khung-keo-dua-tuong',
    ten: 'Mái hiên khung kèo dựa tường · tấm kính',
    loai: 'mai-che',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 4,0 m × Sâu 2,6 m × Cao 2,6 m',
    vatLieu: 'Trụ hộp 110×110, xà 180×100, kèo 55×100, kính / tấm lợp trong',
    moTa: 'Kèo gối vào tường nhà, chỉ cần hai trụ phía trước. Phù hợp hiên, sân sau hoặc lối đi cạnh cửa kính.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'pergola', w: 4.0, d: 2.6, h: 2.6, rise: 0.3, roof: 'glass', mount: 'wall' },
  },

  // ---------- Xích đu – ghế võng ----------
  {
    id: 'xich-du-khung-thep',
    ten: 'Xích đu khung thép 2 chỗ · dây xích',
    loai: 'ghe-vong',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 2,4 m × Sâu 1,7 m × Cao 2,1 m',
    vatLieu: 'Khung chữ A hộp 70×70, xà 90×90, xích Ø7, đệm bọc vải ngoài trời',
    moTa: 'Khung chữ A hai bên, ghế treo bốn dây xích, đệm dày và tựa lưng ngả nhẹ. Bấm “Đưa xích đu” để xem ghế đung đưa.',
    mauMacDinh: 'den-nham',
    noiBat: true,
    params: { kind: 'swingseat', w: 2.4, d: 1.7, h: 2.1 },
  },
  {
    id: 'vong-xep-khung-tron',
    ten: 'Võng xếp khung ống tròn Ø32 · lưới sọc màu',
    loai: 'ghe-vong',
    phongCach: 'hien-dai',
    kichThuoc: 'Dài 2,59 m × Rộng 0,75 m × Cao 0,79 m (chỉnh dài 2,1–2,7 m)',
    vatLieu: 'Khung ống thép Ø32 dày 1,2 mm sơn tĩnh điện, chân đế hộp 40×40, thanh chống Ø27, móc bạc đạn',
    moTa: 'Cấu tạo như võng xếp phổ biến: chân đế gập đôi bằng ống lồng + chốt bấm, hai cọc chữ A bẻ khuỷu bắt chốt xoay vào chân ngang, thanh chống chỉnh 3 nấc trên bát răng cưa, đầu cọc có móc bạc đạn. Lưới đan sọc màu, cây chặn hai đầu, dây quạt chụm lên vòng treo.',
    mauMacDinh: 'xam-ghi',
    noiBat: true,
    params: { kind: 'hammock', w: 2.59, d: 0.745, h: 0.79, frame: 'tron', net: 'sac-mau' },
  },
  {
    id: 'vong-xep-khung-hop',
    ten: 'Võng xếp khung hộp vuông · lưới đỏ',
    loai: 'ghe-vong',
    phongCach: 'hien-dai',
    kichThuoc: 'Dài 2,7 m × Rộng 0,75 m × Cao 0,86 m (chỉnh dài 2,1–2,7 m)',
    vatLieu: 'Khung thép hộp vuông sơn tĩnh điện, chân đế hộp 50 & 40, thanh chống Ø27',
    moTa: 'Khung hộp vuông dày, cứng vững hơn ống tròn. Cùng cấu tạo chân đế gập đôi, cọc chữ A, thanh chống 3 nấc và móc bạc đạn; lưới đỏ đan dày.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'hammock', w: 2.7, d: 0.75, h: 0.86, frame: 'vuong', net: 'do', sag: 0.27 },
  },

  // ---------- Cổng lùa ----------
  {
    id: 'cong-lua-cnc-la',
    ten: 'Cổng lùa tấm CNC họa tiết lá',
    loai: 'cong-lua',
    phongCach: 'cnc',
    kichThuoc: 'Rộng 4,0 m × Cao 1,8 m',
    vatLieu: 'Thép tấm 2 mm cắt CNC, khung sắt hộp 50×50',
    moTa: 'Tấm thép cắt laser họa tiết lá, che chắn tốt mà vẫn lọt sáng. Có ray lùa dưới nền.',
    mauMacDinh: 'den-nham',
    noiBat: true,
    params: { kind: 'slide', w: 4.0, h: 1.8, bars: { dir: 'v', spacing: 0.13 }, finial: 'none', ornament: 'none', cnc: 'leaf' },
  },
  {
    id: 'cong-lua-thanh-dung',
    ten: 'Cổng lùa thanh đứng tối giản',
    loai: 'cong-lua',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 4,2 m × Cao 1,8 m',
    vatLieu: 'Sắt hộp 50×50, thanh đứng 15×30',
    moTa: 'Những thanh đứng mảnh, khoảng cách đều, không hoa văn. Gọn, nhẹ nhìn và dễ vệ sinh.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'slide', w: 4.2, h: 1.8, bars: { dir: 'v', spacing: 0.1, size: 0.018 }, finial: 'none', ornament: 'none', cnc: null },
  },
  {
    id: 'cong-lua-o-vuong',
    ten: 'Cổng lùa khung ô vuông',
    loai: 'cong-lua',
    phongCach: 'hien-dai',
    kichThuoc: 'Rộng 4,0 m × Cao 1,8 m',
    vatLieu: 'Sắt hộp 50×50, ô lưới 20×20',
    moTa: 'Lưới ô vuông đều tạo cảm giác chắc chắn, phong cách công nghiệp hiện đại.',
    mauMacDinh: 'xam-ghi',
    noiBat: false,
    params: { kind: 'slide', w: 4.0, h: 1.8, bars: { dir: 'grid', spacing: 0.22, size: 0.02 }, finial: 'none', ornament: 'none', cnc: null },
  },

  // ---------- Hàng rào chi tiết cao 60 cm (trang chi tiết: pano.html) ----------
  ...[
    ['qua-tram-2', 'Hàng rào mũi giáo · 2 quả trám', 'Song vuông đầu mũi giáo, mỗi tấm hai quả trám lưới 3 × 3 cân đối hai bên.'],
    ['hoa-van-uon', 'Hàng rào mũi giáo · hoa văn uốn', 'Mỗi tấm bốn bộ hoa văn chữ C uốn nguội ôm quanh song, nét cổ điển mềm mại.'],
    ['vong-tron', 'Hàng rào mũi giáo · dải vòng tròn', 'Dải vòng tròn chạy liền giữa hai thanh ngang phía trên, nhịp điệu đều đặn.'],
    ['vom-qua-tram', 'Hàng rào đỉnh vòm · quả trám giữa', 'Thanh trên uốn vòm, mũi giáo cao dần về giữa, quả trám lưới ở tâm mỗi tấm.'],
    ['chu-khoa', 'Hàng rào mũi giáo · dải chữ khoá', 'Dải thanh dẹt so le trên dưới tạo hoa văn chữ khoá phía trên song.'],
    ['qua-tram-3', 'Hàng rào mũi giáo · 3 quả trám', 'Ba quả trám lưới chia đều mỗi tấm, chắc chắn và trang trọng.'],
  ].map(([style, ten, moTa]) => ({
    id: `rao-60-${style}`,
    ten,
    loai: 'rao-sat',
    phongCach: 'co-dien',
    trang: 'pano',
    kichThuoc: 'Cao 1,0 m trên tường 0,5 m · tấm 1,8 m (chỉnh được)',
    vatLieu: 'Trụ hộp 80×80 có chóp, song 20×20, thanh ngang 35×25, mũi giáo',
    moTa: `${moTa} Trụ vuông chóp kim tự tháp, đế trụ bắt bulông nở xuống bệ đá; mọi điểm nối đều hàn.`,
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'fence-detail', style, panels: 3, panelW: 1.8, w: 5.4, h: 1.0, baseH: 0.5 },
  })),

  // ---------- Rào sắt ----------
  {
    id: 'rao-sat-mui-giao',
    ten: 'Hàng rào sắt mũi giáo',
    loai: 'rao-sat',
    phongCach: 'co-dien',
    kichThuoc: 'Mỗi tấm rộng 2,0 m × Cao 1,8 m (chỉnh được)',
    vatLieu: 'Sắt hộp 20×20, trụ sắt 60×60',
    moTa: 'Rào cổ điển đầu mũi giáo, đặt trên chân tường thấp. Chắc chắn, khó trèo.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'fence', w: 6, h: 1.8, panels: 3, bars: { dir: 'v', spacing: 0.12 }, finial: 'spear', ornament: 'none', cnc: null },
  },
  {
    id: 'rao-sat-hoa-van',
    ten: 'Hàng rào sắt hoa văn uốn',
    loai: 'rao-sat',
    phongCach: 'co-dien',
    kichThuoc: 'Mỗi tấm rộng 2,0 m × Cao 1,8 m (chỉnh được)',
    vatLieu: 'Sắt hộp 20×20, sắt đặc uốn hoa văn',
    moTa: 'Hoa văn xoắn ốc lặp lại, đầu bi tròn nhẹ nhàng. Hợp sân vườn và biệt thự.',
    mauMacDinh: 'trang',
    noiBat: false,
    params: { kind: 'fence', w: 6, h: 1.8, panels: 3, bars: { dir: 'v', spacing: 0.15 }, finial: 'ball', ornament: 'scroll', cnc: null },
  },
  {
    id: 'rao-sat-thanh-dung',
    ten: 'Hàng rào sắt thanh đứng đơn giản',
    loai: 'rao-sat',
    phongCach: 'hien-dai',
    kichThuoc: 'Mỗi tấm rộng 2,0 m × Cao 1,7 m (chỉnh được)',
    vatLieu: 'Sắt hộp 20×20, trụ sắt 50×50',
    moTa: 'Mẫu rào cơ bản, chi phí hợp lý, dễ lắp đặt cho mọi công trình.',
    mauMacDinh: 'xam-ghi',
    noiBat: false,
    params: { kind: 'fence', w: 6, h: 1.7, panels: 3, bars: { dir: 'v', spacing: 0.11, size: 0.018 }, finial: 'none', ornament: 'none', cnc: null },
  },

  // ---------- Lan can ----------
  {
    id: 'lan-can-hoa-van',
    ten: 'Lan can hoa văn cổ điển',
    loai: 'lan-can',
    phongCach: 'co-dien',
    kichThuoc: 'Mỗi tấm rộng 1,5 m × Cao 1,1 m (chỉnh được)',
    vatLieu: 'Sắt hộp 20×20, tay vịn sắt 40×60',
    moTa: 'Lan can ban công hoa văn uốn, tay vịn dày dặn. Sang trọng, hợp nhà kiểu cổ điển.',
    mauMacDinh: 'vang-dong',
    noiBat: true,
    params: { kind: 'rail', w: 3, h: 1.1, panels: 2, bars: { dir: 'v', spacing: 0.13 }, finial: 'ball', ornament: 'scroll', cnc: null },
  },
  {
    id: 'lan-can-thanh-ngang',
    ten: 'Lan can thanh ngang hiện đại',
    loai: 'lan-can',
    phongCach: 'hien-dai',
    kichThuoc: 'Mỗi tấm rộng 1,5 m × Cao 1,1 m (chỉnh được)',
    vatLieu: 'Sắt hộp 20×20, tay vịn 40×40',
    moTa: 'Thanh ngang đều đặn, đường nét thẳng, hợp cầu thang và ban công hiện đại.',
    mauMacDinh: 'den-nham',
    noiBat: false,
    params: { kind: 'rail', w: 3, h: 1.1, panels: 2, bars: { dir: 'h', spacing: 0.15, size: 0.025 }, finial: 'none', ornament: 'none', cnc: null },
  },
  {
    id: 'lan-can-cnc',
    ten: 'Lan can tấm CNC hoa văn sóng',
    loai: 'lan-can',
    phongCach: 'cnc',
    kichThuoc: 'Mỗi tấm rộng 1,5 m × Cao 1,1 m (chỉnh được)',
    vatLieu: 'Thép tấm 2 mm cắt CNC, tay vịn sắt 40×40',
    moTa: 'Tấm cắt laser họa tiết sóng, che chắn an toàn cho trẻ nhỏ mà vẫn thoáng.',
    mauMacDinh: 'trang',
    noiBat: false,
    params: { kind: 'rail', w: 3, h: 1.1, panels: 2, bars: { dir: 'v', spacing: 0.13 }, finial: 'none', ornament: 'none', cnc: 'wave' },
  },
];

export function getModel(id) {
  return MODELS.find((m) => m.id === id) || null;
}

export function getColor(id) {
  return COLORS.find((c) => c.id === id) || COLORS[0];
}

export function labelOf(list, id) {
  const item = list.find((x) => x.id === id);
  return item ? item.ten : id;
}
