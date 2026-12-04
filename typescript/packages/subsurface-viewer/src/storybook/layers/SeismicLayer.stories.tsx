import React from "react";

import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { expect, userEvent, waitFor } from "storybook/test";

import { View } from "@deck.gl/core";

import SubsurfaceViewer from "../../SubsurfaceViewer";
import InfoCard from "../../components/InfoCard";
import type { MapMouseEvent } from "../../components/Map";

import { default3DViews, defaultStoryParameters } from "../sharedSettings";

import { getPropsInjectorComponent } from "../sharedHelperComponents";

const SubsurfaceViewerPropsInjector = getPropsInjectorComponent(
    getInjectedProps,
    SubsurfaceViewer
);

const stories: Meta = {
    component: SubsurfaceViewerPropsInjector,
    title: "SubsurfaceViewer / Seismic Layer",
    tags: ["no-dom-test"],
    args: {
        // Add some common controls for all the stories.
        triggerHome: 0,
    },
};
export default stories;

// ---------Layers and data--------------- //
const cage = {
    origin: [-2808.4, -6505.9, 1071.3],
    edgeU: [-275.5, 11609.4, 0],
    edgeV: [6234.6, 147.9, 0],
    edgeW: [0, 0, 1303],
};

/*
 Vertices of a section in the seismic data.
 ^  P01  P11
 |
 Y
 |  P00  P10   
 +---X--->

 sectionZ0Vertices= [ P00, P10, P01, P11 ]
 */
/* prettier-ignore */
const sectionZ0Vertices = [
    -2808.4, -6505.9, 1071.3,
     3426.2, -6358,   1071.3,
    -3083.9,  5103.5, 1071.3,
     3150.7,  5251.4, 1071.3,
];
const sectionZ0TexCoords = [0, 0, 1, 0, 0, 1, 1, 1];
const sectionZ0Indices = [0, 1, 2, 3];

const section0Props = {
    topology: "triangle-strip",
    vertices: sectionZ0Vertices,
    vertexIndices: { value: sectionZ0Indices, size: 4 },
};
const section0TexProps = {
    ...section0Props,
    texCoords: sectionZ0TexCoords,
    valueMap: {
        width: 115,
        height: 103,
        values: "seismic_Z0_115_103.float32",
    },
};

const seismicBounds = [-3083.9, -6505.9, -1071.3, 3426.2, 5251.4, -2374.3];

// ---------In-place array data handling (storybook fails to rebuild non JSon data)--------------- //
const seismicCageLayerId = "seismic_cage_layer";
const seismicSectionsLayerId = "seismic_section_layer";

const injectedProps = {
    //     [seismicCageLayerId]: {
    //         polylinePoints: new Float32Array(cagePoints),
    //         startIndices: new Uint32Array(cageStartIndices),
    //     },
};

function getInjectedProps() {
    return injectedProps;
}

// Small example using polylinesLayer.
const seismicCageLayer = {
    "@@type": "SeismicLayer",
    id: seismicCageLayerId,
    cage: {
        ...cage,
        color: [0, 200, 100],
        widthUnits: "pixels",
        lineWidth: 3,
    },
    ZIncreasingDownwards: true,
};

const colormapSetup = {
    valueRange: [-1, 1],
    clampRange: [-1, 1],
    clampColor: [0, 255, 0, 200],
    undefinedColor: [255, 0, 0, 200],
    smooth: false,
};

const seismicSectionsLayer = {
    ...seismicCageLayer,
    id: seismicSectionsLayerId,
    seismicFences: [section0TexProps],
    showMesh: false,
    colormap: { colormapName: "seismic" },
    colormapSetup: colormapSetup,
};

const smallAxesLayer = {
    "@@type": "AxesLayer",
    id: "small_axes_layer",
    bounds: seismicBounds,
    ZIncreasingDownwards: false,
};

export const SeismicCage: StoryObj<typeof SubsurfaceViewer> = {
    args: {
        id: "seismic_cage",
        layers: [smallAxesLayer, seismicCageLayer],
        views: default3DViews,
    },
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "Display the cage of seismic.",
            },
        },
    },
};

export const SeismicSections: StoryObj<typeof SubsurfaceViewerPropsInjector> = {
    args: {
        id: "seismic_sections",
        layers: [smallAxesLayer, seismicSectionsLayer],
        views: default3DViews,
    },
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "Display the cage of seismic.",
            },
        },
    },
};

const SectionOverlap = ({
    undefinedAlpha = 0,
    singleCategory = false,
}: {
    undefinedAlpha?: number;
    singleCategory?: boolean;
}) => {
    const [event, setEvent] = React.useState<MapMouseEvent>({
        type: "hover",
        infos: [],
    });
    const layers = React.useMemo(
        () => [
            {
                "@@type": "SeismicLayer",
                "@@typedArraySupport": true,
                id: "transparent-section-overlap",
                ZIncreasingDownwards: false,
                pickable: true,
                cage: {
                    origin: [-100, -100, 0],
                    edgeU: [200, 0, 0],
                    edgeV: [0, 200, 0],
                    edgeW: [0, 0, 20],
                    visible: false,
                },
                colormap: new Uint8Array(
                    singleCategory ? [255, 0, 0] : [0, 0, 255, 255, 0, 0]
                ),
                colormapSetup: {
                    valueRange: singleCategory ? [0, 0] : [0, 1],
                    undefinedValue: -999,
                    undefinedColor: [0, 255, 0, undefinedAlpha],
                    smooth: false,
                },
                material: false,
                // Keep the invisible foreground first to test depth occlusion.
                // Partial transparency needs back-to-front drawing for this fixed camera.
                seismicFences: [
                    { z: 20, value: singleCategory ? 0 : -999, offset: 50 },
                    { z: 0, value: singleCategory ? 0 : 0.75, offset: 0 },
                ]
                    .sort((a, b) =>
                        undefinedAlpha > 0 && undefinedAlpha < 255
                            ? a.z - b.z
                            : b.z - a.z
                    )
                    .map(({ z, value, offset }) => ({
                        topology: "triangle-strip",
                        vertices: new Float32Array([
                            -100 + offset,
                            -100,
                            z,
                            100 + offset,
                            -100,
                            z,
                            -100 + offset,
                            100,
                            z,
                            100 + offset,
                            100,
                            z,
                        ]),
                        vertexIndices: {
                            value: new Uint32Array([0, 1, 2, 3]),
                            size: 4,
                        },
                        texCoords: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
                        valueMap: {
                            width: 1,
                            height: 1,
                            values: new Float32Array([value]),
                        },
                    })),
            },
        ],
        [undefinedAlpha, singleCategory]
    );
    return (
        <SubsurfaceViewer
            id="transparent-section-overlap"
            layers={layers}
            views={default3DViews}
            cameraPosition={{
                rotationOrbit: 0,
                rotationX: 90,
                target: undefined,
                zoom: [-125, -125, 0, 175, 125, 20],
            }}
            showReadout={false}
            pickingDepth={1}
            onMouseEvent={setEvent}
        >
            {/* @ts-expect-error Deck.gl View children are not included in SubsurfaceViewer's child type. */}
            <View id="view_1">
                <InfoCard pickInfos={event.infos} />
            </View>
        </SubsurfaceViewer>
    );
};

const expectSectionReadout =
    (
        expectedValue: number,
        propertyName = "Property"
    ): NonNullable<StoryObj["play"]> =>
    async ({ canvasElement }) => {
        const canvas = canvasElement.querySelector("canvas");
        if (!canvas) {
            throw new Error("Deck.gl canvas not found");
        }
        await waitFor(
            async () => {
                const bounds = canvas.getBoundingClientRect();
                await userEvent.pointer({
                    target: canvas,
                    coords: {
                        clientX: bounds.left + bounds.width / 2,
                        clientY: bounds.top + bounds.height / 2,
                    },
                });
                const rows = Array.from(
                    canvasElement.querySelectorAll(
                        'table[aria-label="properties"] tr'
                    )
                );
                const propertyRow = rows.find(
                    (row) =>
                        row.querySelector("td")?.textContent?.trim() ===
                        propertyName
                );
                const value = Number.parseFloat(
                    propertyRow?.querySelectorAll("td")[1]?.textContent ?? ""
                );
                expect(value).toBeCloseTo(expectedValue, 2);
            },
            { timeout: 10000 }
        );
    };

export const TransparentSectionsDoNotOcclude: StoryObj<typeof SectionOverlap> =
    {
        tags: ["rendering-regression"],
        render: () => <SectionOverlap />,
        play: expectSectionReadout(0.75),
        parameters: {
            docs: {
                ...defaultStoryParameters.docs,
                description: {
                    story: "The rear section must remain visible and pickable through a fully transparent undefined section.",
                },
            },
        },
    };

export const OpaqueUndefinedSectionOverlap: StoryObj<typeof SectionOverlap> = {
    tags: ["rendering-regression"],
    render: () => <SectionOverlap undefinedAlpha={255} />,
    play: expectSectionReadout(20, "Depth"),
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "Showing undefined values keeps the near section opaque green, covering the rear section.",
            },
        },
    },
};

export const SemiTransparentUndefinedSectionOverlap: StoryObj<
    typeof SectionOverlap
> = {
    tags: ["rendering-regression"],
    render: () => <SectionOverlap undefinedAlpha={128} />,
    play: expectSectionReadout(20, "Depth"),
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "The offset foreground section is semi-transparent green, not discarded. The red rear section is drawn first so the overlap mixes red and green. This order is correct for the fixed camera, not automatic transparency sorting when orbiting.",
            },
        },
    },
};

export const SingleCategorySection: StoryObj<typeof SectionOverlap> = {
    tags: ["rendering-regression"],
    render: () => <SectionOverlap singleCategory />,
    play: expectSectionReadout(0),
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "A one-entry categorical palette has valueRange [0, 0]. Both sections must render red and remain pickable without dividing by zero.",
            },
        },
    },
};

const seismicSectionsManualRangeLayer = {
    ...seismicSectionsLayer,
    id: "seismic_sections_manual_range",
    colormapSetup: {
        ...colormapSetup,
        valueRange: [-0.5, 0.5],
        clampRange: [-0.5, 0.5],
    },
};

const SeismicSectionsManualRangeReadout: React.FC = () => {
    const [event, setEvent] = React.useState<MapMouseEvent>({
        type: "hover",
        infos: [],
    });
    // Stable layers identity: a new array on every hover re-render would
    // re-create the seismic layer and drop its picking range.
    const layers = React.useMemo(
        () => [smallAxesLayer, seismicSectionsManualRangeLayer],
        []
    );

    return (
        <SubsurfaceViewer
            id="seismic_sections_manual_range"
            layers={layers}
            views={default3DViews}
            showReadout={false}
            pickingDepth={1}
            onMouseEvent={setEvent}
        >
            {/* @ts-expect-error Deck.gl View children are not included in SubsurfaceViewer's child type. */}
            <View id="view_1">
                <InfoCard pickInfos={event.infos} />
            </View>
        </SubsurfaceViewer>
    );
};

export const SeismicSectionsManualColorRange: StoryObj<
    typeof SeismicSectionsManualRangeReadout
> = {
    render: () => <SeismicSectionsManualRangeReadout />,
    play: async ({ canvasElement }) => {
        const deckCanvas = canvasElement.querySelector("canvas");
        if (!deckCanvas) {
            throw new Error("Deck.gl canvas not found");
        }

        // The readout is split across several properties tables (position,
        // then depth and layer values), so read all of them.
        const readoutText = () =>
            Array.from(
                canvasElement.querySelectorAll('table[aria-label="properties"]')
            )
                .map((table) => table.textContent ?? "")
                .join("|");
        const readPropertyValue = (): number | undefined => {
            const rows = canvasElement.querySelectorAll(
                'table[aria-label="properties"] tr'
            );
            for (const row of rows) {
                const cells = row.querySelectorAll("td");
                if (cells[0]?.textContent?.includes("Property")) {
                    const value = Number.parseFloat(
                        cells[1]?.textContent ?? ""
                    );
                    return Number.isFinite(value) ? value : undefined;
                }
            }
            return undefined;
        };
        // A pick can land a few frames after the pointer moves, so wait for
        // the readout text to stop changing before reading it.
        const hoverAndSettle = async (
            x: number,
            y: number
        ): Promise<number | undefined> => {
            const bounds = deckCanvas.getBoundingClientRect();
            await userEvent.pointer({
                target: deckCanvas,
                coords: {
                    clientX: bounds.left + bounds.width * x,
                    clientY: bounds.top + bounds.height * y,
                },
            });
            let previous = readoutText();
            let stableSamples = 1;
            for (
                let attempt = 0;
                attempt < 40 && stableSamples < 4;
                attempt++
            ) {
                await new Promise((resolve) => setTimeout(resolve, 150));
                const current = readoutText();
                stableSamples = current === previous ? stableSamples + 1 : 1;
                previous = current;
            }
            return readPropertyValue();
        };

        let outsideRangePosition: { x: number; y: number } | undefined;
        for (
            let y = 0.35;
            y <= 0.9 && outsideRangePosition === undefined;
            y += 0.05
        ) {
            for (
                let x = 0.4;
                x <= 0.7 && outsideRangePosition === undefined;
                x += 0.05
            ) {
                const value = await hoverAndSettle(x, y);
                if (value !== undefined && Math.abs(value) > 0.6) {
                    outsideRangePosition = { x, y };
                }
            }
        }

        if (outsideRangePosition === undefined) {
            throw new Error(
                "No sample outside the manual color interval was picked"
            );
        }

        // Leave the pointer on the found sample so the captured readout
        // matches the value asserted here.
        const settledValue = await hoverAndSettle(
            outsideRangePosition.x,
            outsideRangePosition.y
        );
        expect(Math.abs(settledValue ?? 0)).toBeGreaterThan(0.6);
    },
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "The interaction hovers a seismic sample outside the manual color interval and verifies its value in the readout.",
            },
        },
    },
};

const seismicSectionsWithMaterialLayer = {
    ...seismicSectionsLayer,
    id: "seismic_sections_with_material",
    material: {
        ambient: 0.35,
        diffuse: 0.9,
        shininess: 32,
        specularColor: [38, 38, 38],
    },
};

export const SeismicSectionsWithMaterial: StoryObj<
    typeof SubsurfaceViewerPropsInjector
> = {
    args: {
        id: "seismic_sections",
        layers: [smallAxesLayer, seismicSectionsWithMaterialLayer],
        views: default3DViews,
    },
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "Display the cage of seismic.",
            },
        },
    },
};
