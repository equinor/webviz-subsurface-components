import React from "react";

import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { expect, userEvent, waitFor } from "storybook/test";

import { View } from "@deck.gl/core";

import SubsurfaceViewer from "../../../SubsurfaceViewer";
import InfoCard from "../../../components/InfoCard";
import type { MapMouseEvent } from "../../../components/Map";

import { default3DViews, defaultStoryParameters } from "../../sharedSettings";

const MapOverlap = ({
    discrete = false,
    foregroundAlpha = 0,
}: {
    discrete?: boolean;
    foregroundAlpha?: number;
}) => {
    const isSemiTransparent = foregroundAlpha > 0 && foregroundAlpha < 255;
    const [event, setEvent] = React.useState<MapMouseEvent>({
        type: "hover",
        infos: [],
    });
    const layers = React.useMemo(
        () =>
            [
                { id: "front", z: 20, offset: 50, value: 2 },
                { id: "rear", z: 0, offset: 0, value: 0.75 },
            ]
                // Partial transparency needs back-to-front drawing for this fixed camera.
                .sort((a, b) => (isSemiTransparent ? a.z - b.z : b.z - a.z))
                .map(({ id, z, offset, value }) => ({
                    "@@type": "MapLayer",
                    "@@typedArraySupport": true,
                    id,
                    name: `${id} map`,
                    frame: {
                        origin: [-100 + offset, -100],
                        count: [2, 2],
                        increment: [200, 200],
                        rotDeg: 0,
                    },
                    meshData: new Float32Array(4).fill(z),
                    // Exercise continuous node properties and discrete cell properties.
                    propertiesData: discrete
                        ? new Uint16Array([id === "front" ? 2 : 1])
                        : new Float32Array(4).fill(value),
                    ...(discrete
                        ? {
                              colorMapFunction: new Uint8Array([
                                  0, 0, 255, 255, 0, 0, 255, 0, 0,
                              ]),
                              discretePropertyValueNames: [
                                  { value: 0, name: "Blue" },
                                  { value: 1, name: "Red" },
                                  { value: 2, name: "Clamped" },
                              ],
                          }
                        : { colorMapName: "seismic" }),
                    colorMapRange: [0, 1],
                    colorMapClampColor: [0, 255, 0, foregroundAlpha],
                    ZIncreasingDownwards: false,
                    material: false,
                    pickable: !isSemiTransparent,
                })),
        [discrete, foregroundAlpha, isSemiTransparent]
    );
    return (
        <SubsurfaceViewer
            id="map-transparent-overlap"
            layers={layers}
            views={default3DViews}
            cameraPosition={{
                rotationOrbit: 0,
                rotationX: 90,
                target: isSemiTransparent ? [25, 0, 10] : undefined,
                zoom: isSemiTransparent ? 1.25 : [-125, -125, 0, 175, 125, 20],
            }}
            pickingDepth={1}
            showReadout={false}
            onMouseEvent={setEvent}
        >
            {/* @ts-expect-error Deck.gl View children are not included in SubsurfaceViewer's child type. */}
            <View id="view_1">
                {!isSemiTransparent && <InfoCard pickInfos={event.infos} />}
            </View>
        </SubsurfaceViewer>
    );
};

const stories: Meta<typeof MapOverlap> = {
    title: "SubsurfaceViewer / Map Layer / Transparent Overlap",
    component: MapOverlap,
    tags: ["no-dom-test", "rendering-regression"],
    parameters: {
        docs: {
            ...defaultStoryParameters.docs,
            description: {
                story: "The offset foreground map has out-of-range values colored green. Alpha zero must leave the rear map visible and pickable; nonzero alpha must preserve the foreground map. Clamp colors exercise the fragment shader directly: undefined cells are already removed by the map worker. Semi-transparent examples are visual-only, with picking disabled, and draw the rear map first so its red color contributes to the overlap. This order is correct for the fixed camera, not automatic transparency sorting when orbiting.",
            },
        },
    },
};
export default stories;

const expectPickedMap =
    (expectedId: string): NonNullable<StoryObj["play"]> =>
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
                const readout = canvasElement.querySelector(
                    'table[aria-label="info-card"]'
                );
                expect(readout?.textContent).toContain(`${expectedId} map`);
                expect(readout?.textContent).not.toContain(
                    `${expectedId === "rear" ? "front" : "rear"} map`
                );
            },
            { timeout: 10000 }
        );
    };

export const ContinuousTransparent: StoryObj<typeof MapOverlap> = {
    args: { foregroundAlpha: 0 },
    play: expectPickedMap("rear"),
};

export const ContinuousOpaque: StoryObj<typeof MapOverlap> = {
    args: { foregroundAlpha: 255 },
    play: expectPickedMap("front"),
};

export const ContinuousSemiTransparent: StoryObj<typeof MapOverlap> = {
    args: { foregroundAlpha: 128 },
};

export const DiscreteTransparent: StoryObj<typeof MapOverlap> = {
    args: { discrete: true, foregroundAlpha: 0 },
    play: expectPickedMap("rear"),
};

export const DiscreteOpaque: StoryObj<typeof MapOverlap> = {
    args: { discrete: true, foregroundAlpha: 255 },
    play: expectPickedMap("front"),
};

export const DiscreteSemiTransparent: StoryObj<typeof MapOverlap> = {
    args: { discrete: true, foregroundAlpha: 128 },
};
