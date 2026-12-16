import React, { useEffect, useState } from 'react';
import { CheckCircle2, Gift, MessageSquareHeart, Send, Star } from 'lucide-react';
import type { LineUser } from '../lib/auth';
import { checkReviewStatus, maskUserName, submitReview } from '../lib/reviews';

interface ReviewFormCardProps {
  lineUser: LineUser | null;
  onLineLogin: () => void;
  sourceType: 'life_report' | 'quick_chess';
  sourceId: string;
  dayMasterTag: string;
  defaultName?: string;
  defaultCity?: string;
  compact?: boolean;
}

const CITY_OPTIONS = [
  '基隆',
  '台北',
  '新北',
  '桃園',
  '新竹',
  '苗栗',
  '台中',
  '彰化',
  '南投',
  '雲林',
  '嘉義',
  '台南',
  '高雄',
  '屏東',
  '宜蘭',
  '花蓮',
  '台東',
  '澎湖',
  '金門',
  '馬祖',
  '香港',
  '澳門',
  '越南',
  '日本',
  '新加坡',
  '馬來西亞',
  '海外',
];

export const ReviewFormCard: React.FC<ReviewFormCardProps> = ({
  lineUser,
  onLineLogin,
  sourceType,
  sourceId,
  dayMasterTag,
  defaultName,
  defaultCity = '台北',
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(!compact);
  const [rating, setRating] = useState(5);
  const [city, setCity] = useState(defaultCity.replace(/市|縣/g, '').slice(0, 2) || '台北');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [existingStatus, setExistingStatus] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const isLifeReport = sourceType === 'life_report';
  const maskedName = maskUserName(defaultName || lineUser?.displayName || '善');

  useEffect(() => {
    let active = true;
    if (!lineUser || !sourceId) {
      setAlreadyReviewed(false);
      return;
    }
    checkReviewStatus(sourceId).then((res) => {
      if (!active) return;
      if (res.reviewed) {
        setAlreadyReviewed(true);
        setExistingStatus(res.status);
      }
    });
    return () => {
      active = false;
    };
  }, [lineUser, sourceId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (content.trim().length < 8) {
      setError('請至少寫下 8 個字的使用心得喔！');
      return;
    }
    setSubmitting(true);
    const res = await submitReview({
      displayNameMasked: maskedName,
      city,
      dayMasterTag,
      sourceType,
      sourceId,
      rating,
      content: content.trim(),
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || '送出失敗，請稍後再試');
      return;
    }
    setSubmitted(true);
  };

  if (alreadyReviewed) {
    return (
      <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/15 space-y-1 text-center">
        <CheckCircle2 className="w-5 h-5 text-emerald-300 mx-auto" />
        <p className="text-xs font-bold text-zinc-100">
          {isLifeReport
            ? '✓ 您已為這份終身命盤填寫過評價（每份命盤限填一次）'
            : '✓ 您已為這組單卦留下回饋，感謝您的分享'}
        </p>
        {isLifeReport && (
          <p className="text-[11px] text-zinc-300">
            {existingStatus === 'approved'
              ? '此評價已審核上架，3 張象棋單卦券已發放至您的 LINE 帳號。'
              : '評價審核中，通過後將自動發放 3 張象棋單卦券至您的 LINE 帳號。'}
          </p>
        )}
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="rounded-2xl p-4 bg-emerald-500/12 border border-emerald-500/40 space-y-1.5 text-center">
        <CheckCircle2 className="w-6 h-6 text-emerald-300 mx-auto" />
        <p className="text-xs font-bold text-emerald-200">
          感謝留下真實心得！已送交天心仙姑審核
        </p>
        <p className="text-[11px] text-zinc-200 leading-relaxed">
          {isLifeReport ? (
            <>
              審核通過上架首頁後，系統將自動發放{' '}
              <span className="text-[#F3D57C] font-bold">3 張象棋單卦券</span> 至您的 LINE 帳號。
            </>
          ) : (
            '您的真實回饋經審核後將刊登於首頁，讓更多善信參考！'
          )}
        </p>
      </div>
    );
  }

  if (compact && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#2A1320] to-[#1A1324] border border-[#D4AF37]/45 text-left flex items-center justify-between gap-2 hover:border-[#F3D57C] transition"
      >
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#F3D57C] flex items-center gap-1.5">
            {isLifeReport ? (
              <>
                <Gift className="w-3.5 h-3.5" /> 留下評價贈 3 張象棋單卦券
              </>
            ) : (
              <>
                <MessageSquareHeart className="w-3.5 h-3.5" /> 覺得準嗎？留一句真實心得
              </>
            )}
          </p>
          <p className="text-[11px] text-zinc-300">
            {isLifeReport ? '每份終身命盤限填一次，審核通過即自動發券' : '分享你的單卦回饋，審核後刊登於首頁'}
          </p>
        </div>
        <span className="text-xs font-bold text-white px-2.5 py-1 rounded-full bg-[#C81E3A] shrink-0">
          去評價 ›
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-2xl p-4 bg-gradient-to-b from-[#1D1322] to-[#131019] border border-[#D4AF37]/40 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs font-black text-[#F3D57C] flex items-center gap-1.5">
            {isLifeReport ? (
              <>
                <Gift className="w-4 h-4" /> 留下真實評價・贈 3 張象棋單卦券 🎟️
              </>
            ) : (
              <>
                <MessageSquareHeart className="w-4 h-4" /> 留下單卦真實回饋
              </>
            )}
          </p>
          <p className="text-[11px] text-zinc-300 leading-relaxed">
            匿名顯示為「{city}・{maskedName}」（{dayMasterTag}）
            {isLifeReport
              ? '，每份終身命盤限評一次，審核上架後自動發放 3 張單卦券。'
              : '，經仙姑審核後將刊登於首頁（單卦回饋不另贈單卦券）。'}
          </p>
        </div>
      </div>

      {!lineUser ? (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] text-zinc-200">
            {isLifeReport
              ? '請先登入 LINE 帳號，審核通過後系統才能把 3 張象棋單卦券直接匯入您的專屬帳戶：'
              : '請先登入 LINE 帳號即可留下您的單卦真實回饋：'}
          </p>
          <button
            type="button"
            onClick={onLineLogin}
            className="w-full py-2.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-xs transition"
          >
            {isLifeReport ? '用 LINE 登入留評價・領 3 張單卦券' : '用 LINE 登入留下回饋'}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Star Rating + City */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 focus:outline-none"
                  aria-label={`${star} 顆星`}
                >
                  <Star
                    className={`w-5 h-5 transition ${
                      star <= rating
                        ? 'text-[#F3D57C] fill-[#F3D57C]'
                        : 'text-zinc-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-bold text-[#F3D57C] ml-1">{rating}.0</span>
            </div>

            <div className="flex items-center gap-1.5">
              <label className="text-[11px] text-zinc-300">地區</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
              >
                {CITY_OPTIONS.map((c) => (
                  <option key={c} value={c} className="bg-[#15131B] text-white">
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={220}
            placeholder={
              sourceType === 'life_report'
                ? '例如：把八字跟 32 顆象棋合起來看超準，點破我事業格的盲點…（至少 8 字）'
                : '例如：問明年換工作直接給出明確結論和條件，點破我冰山下的猶豫…（至少 8 字）'
            }
            className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#D4AF37] resize-none"
          />

          <div className="flex items-center justify-between text-[10px] text-zinc-300">
            <span>
              {error ? (
                <span className="text-rose-300 font-bold">{error}</span>
              ) : isLifeReport ? (
                '審核通過後自動入帳 3 張單卦券'
              ) : (
                '感謝分享真實單卦體驗'
              )}
            </span>
            <span>{content.trim().length} / 220</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C81E3A] to-[#9E142C] text-white font-bold text-xs hover:brightness-110 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting
              ? '送出審核中…'
              : isLifeReport
              ? '送出評價（審核通過領 3 張單卦券）'
              : '送出單卦回饋'}
          </button>
        </form>
      )}
    </div>
  );
};
