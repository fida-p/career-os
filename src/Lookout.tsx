import { useId } from 'react'

// Cut-paper landscape. Keep the scene decorative and out of the focus order.
export default function Lookout() {
  const id = useId()
  return <svg aria-hidden="true" focusable="false" className="lookout" viewBox="0 0 600 230" fill="none" preserveAspectRatio="xMaxYMax meet">
    <defs>
      <path id={id} d="M0 0l-3 13 1-1-4 10 3-1-6 11 4-2-6 11 9-2v5h4v-5l9 2-6-12 4 3-6-12 3 2-4-10 1 1Z"/>
      <pattern id={id+'-lines'} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(29)">
        <path d="M1 0v4" stroke="var(--ridge)" strokeWidth="1"/>
      </pattern>
    </defs>
    <circle cx="388" cy="88" r="47" fill="var(--sun)"/>
    <g fill="var(--sky)" stroke="var(--sky)" strokeLinecap="round">
      <path d="M290 75h135m-93 6h29m46 16h51m-84 6h22" strokeWidth="2"/>
    </g>
    <path stroke="var(--pine)" strokeWidth="1.6" strokeLinecap="round" d="M260 67q7 0 10 5 2-7 10-9m1-13q4 0 7 4 2-5 7-6m-72 36q5-1 7 3 2-5 7-5"/>
    <path fill="var(--far)" d="m50 212 76-36 29-20 12 1 38-31 9 3 39-29 19 11 19-13 24 11 18-6 28 13 11-4 49 19 72-50 18 8 31-24 19 9 39-21v177H50Z"/>
    <path fill="var(--ridge)" d="m108 211 73-33 35-26 16-3 23-20 12 2 40-41 25 27 12 4 37 33 35-8 39 30 145-81v135H108Z"/>
    <path fill="var(--ice)" d="m256 129 11 2 40-41 25 27 12 4 26 24-30-17-12 1-19-23 5 14-13-7-18 26 4-14-18 13-3-4-26 18Z"/>
    <path fill={`url(#${id}-lines)`} d="m307 90 25 27 12 4 37 33 35-8 39 30-83 43Z"/>
    <path fill="var(--haze)" d="m0 230 105-40 32 1 74-33 37 6 33 16 62-4 73-33 32 2 77-33 75-11v129Z"/>
    <path fill="var(--forest)" d="m69 230 58-26 42-6 39-14 71 4 121-29 28-18 43-11 32 7 55-5 42-39v137Z"/>
    <g fill="var(--forest)">
      {[181,194,209,221,245,332,350,365,383,393,401,410,419,427,516,529,540,548,564,578,594].map((x,i) =>
        <use key={x} href={'#'+id} transform={`translate(${x} ${(x<300?194:x<430?175-(x-330)*.32:145-(x-515)*.45)}) scale(${.28+(i*7%11)*.027}) translate(0 -41)`}/>)}
    </g>
    <g stroke="var(--pine)" strokeLinejoin="round">
      <path d="M451 143l5-38h27l6 37m-34-35 32 29m-5-29-29 30m16-28v26" strokeWidth="2.5"/>
      <path d="M449 104h40V84h-40Z" fill="var(--pine)"/>
      <path d="M451 87h12v8h-12Zm14 0h9v8h-9Zm11 0h11v8h-11Z" fill="var(--sun)"/>
      <path d="m441 84 19-10h22l14 10Zm2 20h52v4h-52Z" fill="var(--pine)"/>
      <path d="M444 104v-6h50v6m-34-30V53" strokeWidth="1.6"/>
      <path d="M461 53q7 5 16 2-4 6-16 6Z" fill="var(--flag)" stroke="none"/>
      <path d="M453 109l-19 33m24-33-19 33m11-26h4m-8 6h4m-7 6h4m-7 6h4"/>
    </g>
    <path fill="var(--pine)" d="m136 230 64-19 64 2 43-10 25-13 47-8 49-35 10-2 8-8 27-3 27 5 7 9 55-12 38-9v103Z"/>
    <path fill="var(--trail)" d="M453 230c-36-21 30-29 13-44-9-8-48-5-44-16 2-7 48-20 39-33 16 12-28 27-29 33-1 5 29 3 42 11 26 16-35 28 8 49Z"/>
    <g fill="var(--pine)">
      {[ [273,184,.8],[301,185,.55],[354,144,1.17],[368,152,.86],[381,126,1.3],[399,134,.86],[512,103,1.45],[531,75,2.35],[555,102,1.45],[577,26,3.43],[597,51,2.9] ].map(([x,y,s]) =>
        <use key={x} href={'#'+id} transform={`translate(${x} ${y}) scale(${s})`}/>)}
    </g>
    <path stroke="var(--trail)" opacity=".58" d="m333 208 28-9 13-9m-19 24 18-6m-1 13 39-12m-16-12 16-3m-18-14 13-8m104 30 32-10m-14 20 43-13m-20 19 31-9m-81-36 19-6"/>
  </svg>
}
