// Captions for the drawings. `fig` names a model state in src/scripts/drawing.js;
// the services are matched to `serviceFigures` in order.

export interface Figure {
  fig: string;
  no: string;
  caption: string;
  /** A line of code shown above the caption. */
  code?: string;
}

export const figures = {
  intro: {
    fig: 'system',
    no: 'FIG. 01',
    caption: 'A cloud of records, one integration framework, the systems it reaches / Isometric',
  },
  work: { fig: 'stairs', no: 'FIG. 03', caption: 'One step per role, in order of start date / Isometric' },
  about: { fig: 'block', no: 'FIG. 04', caption: 'Three layers, one block / Isometric' },
  contact: { fig: 'slot', no: 'FIG. 05', caption: 'One open slot / Isometric' },
} satisfies Record<string, Figure>;

export const serviceFigures: Figure[] = [
  {
    fig: 'integration',
    no: 'FIG. 02.1',
    caption: 'Inbound and outbound through one framework / Axonometric',
    code: "HttpResponse res = Outbound.to('orders').get(orderId);",
  },
  {
    fig: 'layers',
    no: 'FIG. 02.2',
    caption: 'Controller, Service, Selector / Front elevation',
    code: 'OrderController > OrderService > OrderSelector',
  },
  {
    fig: 'async',
    no: 'FIG. 02.3',
    caption: 'Work items through Queueable lanes / Isometric',
    code: 'System.enqueueJob(new MatchWorkItems(scope));',
  },
  {
    fig: 'components',
    no: 'FIG. 02.4',
    caption: 'One shared component library / Axonometric',
    code: '<c-record-list records={rows} onloadmore={loadMore}>',
  },
];

export const holdButton = 'Hold to pull apart';
