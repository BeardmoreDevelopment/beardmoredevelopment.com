// Captions for the drawings. `fig` names a model state in src/scripts/drawing.js;
// the services are matched to `serviceFigures` in order.

export interface Figure {
  fig: string;
  no: string;
  caption: string;
  /** What the drawing shows, for visitors who cannot see it. */
  alt: string;
  /** A line of code shown above the caption. Illustrative, and labelled as such. */
  code?: string;
}

export const figures = {
  intro: {
    fig: 'system',
    no: 'FIG. 01',
    caption: 'A cloud of records, one integration framework, the systems it reaches / Isometric',
    alt: 'Diagram: Salesforce connected through an integration framework to a REST API, a data store and queues.',
  },
  work: {
    fig: 'stairs',
    no: 'FIG. 03',
    caption: 'One step per role, in order of start date / Isometric',
    alt: 'Diagram: a staircase with one step per role, the earliest at the bottom.',
  },
  about: {
    fig: 'block',
    no: 'FIG. 04',
    caption: 'Three layers, one block / Isometric',
    alt: 'Diagram: three layers stacked into one block, labelled Keep it simple.',
  },
  contact: {
    fig: 'slot',
    no: 'FIG. 05',
    caption: 'One open slot / Isometric',
    alt: 'Diagram: a stack of cubes with one empty slot, labelled Available.',
  },
} satisfies Record<string, Figure>;

export const serviceFigures: Figure[] = [
  {
    fig: 'integration',
    no: 'FIG. 02.1',
    caption: 'Inbound and outbound through one framework / Axonometric',
    alt: 'Diagram: requests and responses pass between Salesforce and a REST API, a data store and queues through one integration framework.',
    code: "HttpResponse res = Outbound.to('orders').get(orderId);",
  },
  {
    fig: 'layers',
    no: 'FIG. 02.2',
    caption: 'Controller, Service, Selector / Front elevation',
    alt: 'Diagram: five stacked layers, from top to bottom UI, Controller, Service, Selector and Data.',
    code: 'OrderController > OrderService > OrderSelector',
  },
  {
    fig: 'async',
    no: 'FIG. 02.3',
    caption: 'Work items through Queueable lanes / Isometric',
    alt: 'Diagram: work items on the left pass through three parallel Queueable Apex lanes and come out as results on the right.',
    code: 'System.enqueueJob(new ProcessRecords(scope));',
  },
  {
    fig: 'components',
    no: 'FIG. 02.4',
    caption: 'One shared component library / Axonometric',
    alt: 'Diagram: a page layout assembled from one set of shared components.',
    code: '<c-record-list records={rows} onloadmore={loadMore}>',
  },
];

// The button on each figure, before and after it is pressed.
export const pullApart = 'Pull apart';
export const putBack = 'Put back';
export const illustrative = 'illustrative';
