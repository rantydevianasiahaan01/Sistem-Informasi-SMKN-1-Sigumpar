import toast from "react-hot-toast";
import { bkApi, pesanError } from "../../api/bkApi";

/** Buka lampiran tersimpan (unduh lewat API karena butuh token). */
export const bukaLampiran = async (lampiran) => {
  try {
    const res = await bkApi.unduhLampiran(lampiran.id);
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = lampiran.nama_file || `lampiran-${lampiran.id}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    toast.error(pesanError(err, "Gagal mengunduh lampiran"));
  }
};
