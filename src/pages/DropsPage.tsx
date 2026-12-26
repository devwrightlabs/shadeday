import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Heart, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import { generateHarmony, getDailyColors, getUtcDateString } from '../utils/colorEngine';
import { CREATOR_TIP_AMOUNTS, PegPaySku } from '../utils/pegpay';
import { SavedPalette, SentCreatorTip, ShadeDayState } from '../utils/storage';
import { PegPayModal } from '../components/PegPayModal';
import { SuccessBanner } from '../components/StateViews';

interface DropsPageProps {
  state: ShadeDayState;
  onClaimDrop: (dateStr: string, palette: SavedPalette) => void;
  onRecordTip: (tip: SentCreatorTip) => void;
  onSendToStudio: (hexes: string[], title: string) => void;
}

interface CreatorPaletteDrop {
  id: string;
  title: string;
  creatorHandle: string;
  lightingNote: string;
  swatches: string[];
}

const COMMUNITY_DROPS: CreatorPaletteDrop[] = [
  {
    id: 'kyoto-matcha',
    title: 'Kyoto Matcha Ceramic',
    creatorHandle: '@sora_design',
    lightingNote: 'Balanced for warm morning daylight & e-ink mobile cards',
    swatches: ['#F6F4EE', '#E7E3D7', '#587857', '#C86D4A', '#1E241E'],
  },
  {
    id: 'nassau-coral',
    title: 'Nassau Reef & Limestone',
    creatorHandle: '@island_chroma',
    lightingNote: 'High-contrast AA text pairs built for bright outdoor phone glare',
    swatches: ['#FBF8F3', '#EDE7DC', '#E0604A', '#1F8A8C', '#162022'],
  },
  {
    id: 'amber-vinyl',
    title: 'Midnight Vinyl Lounge',
    creatorHandle: '@kofi_ink',
    lightingNote: 'Dim-room dark theme with warm ochre focus indicators',
    swatches: ['#FAF7F2', '#EFE8DC', '#D4922B', '#3E5C76', '#181512'],
  },
];

export function DropsPage({
  state,
  onClaimDrop,
  onRecordTip,
  onSendToStudio,
}: DropsPageProps) {
  const navigate = useNavigate();
  const todayStr = getUtcDateString();
  const dailyDropColors = useMemo(() => {
    const raw = getDailyColors(todayStr, 'shadeday-drop-v1');
    return generateHarmony(raw[0].hex, 'split');
  }, [todayStr]);

  const isClaimed = state.claimedDrops.includes(todayStr);
  const [toast, setToast] = useState<string | null>(null);
  const [tipTarget, setTipTarget] = useState<{
    creatorHandle: string;
    paletteTitle: string;
    sku: PegPaySku;
  } | null>(null);

  const handleClaimToday = () => {
    const palette: SavedPalette = {
      id: `drop-${todayStr}`,
      name: `Pi-Stamped Drop · ${todayStr}`,
      swatches: dailyDropColors,
      source: 'daily_drop',
      stampedDate: todayStr,
      createdAt: new Date().toISOString(),
    };
    onClaimDrop(todayStr, palette);
    setToast(`Claimed today’s Pi-Stamped Drop (${todayStr}) to your offline vault!`);
  };

  return (
    <div className="space-y-4">
      {toast && <SuccessBanner message={toast} />}

      {/* Today's Pi-Stamped Limited Daily Drop */}
      <section className="rounded-3xl border border-[#171513] bg-[#171513] p-5 text-[#FAF8F5] space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[#F2B84B]">
              <Sparkles className="h-3.5 w-3.5" />
              Limited Daily Drop · {todayStr} UTC
            </p>
            <h1 className="mt-1 text-lg font-extrabold">Pi-Stamped Studio Edition</h1>
            <p className="mt-0.5 text-xs text-[#C7C0B6]">
              Collect today’s curated 5-role system stamped with the UTC date seal. Free to claim before 00:00 UTC.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[12px] font-bold text-[#F2B84B]">
            Pi-Stamped
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {dailyDropColors.map((s) => (
            <div key={s.role} className="space-y-1 text-center">
              <div
                className="h-14 rounded-xl border border-white/15"
                style={{ backgroundColor: s.hex }}
              />
              <p className="font-mono text-[12px] text-[#C7C0B6]">{s.hex}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleClaimToday}
            disabled={isClaimed}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF8F5] px-3 text-xs font-extrabold text-[#171513] disabled:opacity-70"
          >
            <CheckCircle2 className="h-4 w-4 text-[#2A8C82]" />
            {isClaimed ? 'Claimed in Vault' : 'Claim Free Drop'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSendToStudio(
                dailyDropColors.map((s) => s.hex),
                `Pi-Stamped Drop ${todayStr}`
              );
              navigate('/studio');
            }}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-[#FAF8F5]"
          >
            <Palette className="h-4 w-4" />
            Try in Studio
          </button>
        </div>
      </section>

      {/* Community Creator Palettes + Non-Custodial Pi Tips */}
      <section className="space-y-3">
        <div className="px-1">
          <h2 className="text-sm font-extrabold text-[#171513]">Community Palette Creators</h2>
          <p className="text-xs text-[#6B655E]">
            Support creators whose palettes you love with direct, non-custodial Pi tips via PegPay.
          </p>
        </div>

        {COMMUNITY_DROPS.map((item) => (
          <article
            key={item.id}
            className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#171513]">{item.title}</h3>
                <p className="text-xs font-semibold text-[#2A8C82]">{item.creatorHandle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSendToStudio(item.swatches, item.title);
                  navigate('/studio');
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-xs font-bold text-[#171513]"
              >
                <Palette className="h-3.5 w-3.5" />
                Studio
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {item.swatches.map((hex) => (
                <div
                  key={hex}
                  className="h-12 rounded-xl border border-black/10"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>

            <p className="text-[12px] leading-relaxed text-[#6B655E]">{item.lightingNote}</p>

            {/* Non-custodial Pi tip row */}
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#5E5851]">
                <span className="inline-flex items-center gap-1">
                  <Heart className="h-3.5 w-3.5 text-[#E05A47]" />
                  Tip {item.creatorHandle} in Pi
                </span>
                <span className="text-[12px] text-[#6B655E]">Powered by PegPay</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {CREATOR_TIP_AMOUNTS.map((t) => (
                  <button
                    key={t.sku}
                    type="button"
                    onClick={() =>
                      setTipTarget({
                        creatorHandle: item.creatorHandle,
                        paletteTitle: item.title,
                        sku: t.sku,
                      })
                    }
                    className="min-h-[44px] rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-2 text-xs font-bold text-[#171513] hover:border-[#171513] active:scale-[0.98]"
                  >
                    {t.piAmount} Pi
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}

        <div className="flex items-center gap-2 rounded-2xl border border-[#E7E2DA] bg-[#F5F1EA] px-3.5 py-2.5 text-[12px] text-[#5E5851]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#2A8C82]" />
          <span>Creator tips settle directly in Pi via PegPay — ShadeDay never holds or escrows funds.</span>
        </div>
      </section>

      {tipTarget && (
        <PegPayModal
          open={true}
          sku={tipTarget.sku}
          title={`Tip ${tipTarget.creatorHandle}`}
          subtitle={`Appreciation tip for "${tipTarget.paletteTitle}"`}
          recipientNote="100% direct non-custodial creator tip settled via PegPay. Pure appreciation — not a purchase of financial rights."
          onClose={() => setTipTarget(null)}
          onConfirmed={(quote) => {
            onRecordTip({
              id: `tip-${Date.now().toString(36)}`,
              creatorHandle: tipTarget.creatorHandle,
              paletteTitle: tipTarget.paletteTitle,
              piAmount: quote.piAmount,
              sentAt: new Date().toISOString(),
            });
            setToast(`Sent ${quote.piAmount} Pi tip to ${tipTarget.creatorHandle} via PegPay!`);
            setTipTarget(null);
          }}
        />
      )}
    </div>
  );
}
