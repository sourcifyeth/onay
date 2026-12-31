// The home page of the app. It answers one question: is Onay ready to check the next request?
// All is in the middle: the large eye, which follows the cursor, the readiness as the headline,
// the open steps of the setup as a list with a strong frame, and the signing requests that have a
// tab. The page does not use the cards of the review page, so that the two do not look alike.
import { OnayEye } from '../OnayLogo'
import { homeOf, type HomeProps } from './home/model'
import { Alerts, ChainsFoot, Numeral, Requests, StatusDots, StepActions } from './home/parts'

export function HomeTab(props: HomeProps) {
  const home = homeOf(props)
  return (
    // the page fills the window below the tab row
    <div className="flex min-h-[668px] flex-col items-center bg-[radial-gradient(70%_55%_at_50%_0%,#d7e9ff,#ffffff)] px-8 pt-12 pb-9">
      <header className="flex flex-col items-center text-center">
        {/* the eye is pink when something that Onay needs is missing */}
        <OnayEye size={92} sad={home.head.tone === 'bad'} />
        <h1 className="pt-5 text-[32px] leading-tight font-semibold tracking-tight text-[#071E52]">
          {home.head.title}
        </h1>
        <p className="pt-1 text-sm text-gray-600">{home.head.text}</p>
        <StatusDots home={home} />
        <Alerts home={home} />
      </header>

      {home.steps.length > 0 && (
        <section className="mt-9 w-full max-w-[640px]">
          <h2 className="pb-3 text-center text-base font-semibold text-[#071E52]">
            Finish the setup <span className="font-normal text-gray-400">· {home.steps.length} left</span>
          </h2>
          <ol className="divide-y divide-cerulean-blue-200 border-y-2 border-cerulean-blue-400">
            {home.steps.map((step, at) => (
              <li key={step.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                <Numeral solid={at === 0}>{at + 1}</Numeral>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-gray-900">
                    {step.title}
                    {step.optional && <span className="pl-2 text-xs font-normal text-gray-400">optional</span>}
                  </span>
                  <span className="block text-[13px] leading-snug text-gray-600">{step.text}</span>
                </span>
                <StepActions step={step} />
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-10 w-full max-w-[640px]">
        <Requests home={home} />
      </section>
      <ChainsFoot home={home} />
    </div>
  )
}
