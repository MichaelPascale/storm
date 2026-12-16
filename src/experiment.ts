/* experiment.ts
 * Define the jsPsych experiment timeline.
 *
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-16
 */

import {JsPsych, type TrialType} from "jspsych";
import jsp_ins from '@jspsych/plugin-instructions';
import jsp_key from '@jspsych/plugin-html-keyboard-response';
import jsp_plugin_rate from "./plugins/rate";
import jsp_plugin_guess from "./plugins/guess";
import { storm_rand_kandel_trunc } from "./util";

import storm_config from "./config.json" with {type: "json"};
import storm_order from "./order.json" with {type: "json"};

export default function (jsPsych: JsPsych, params: URLSearchParams, stimuli: string[], set_index: number, abort: Function) {

    if (set_index >= storm_order.length)
        throw Error("Invalid set number for the specific orderfile.")

    const orders = storm_order[set_index];
    if (orders == undefined)
        throw Error("Invalid orderfile.");

    const order_index = Number.parseInt(params.get("ord") || "0");
    if (Number.isNaN(order_index) || order_index < 0 || order_index >= orders.length)
        throw Error("Invalid order parameter.");

    const order = orders[order_index]?.map((i)=>storm_config.random.blur[i-1]);
    if (order == undefined || order.length != stimuli.length)
        throw Error("Invalid orderfile.");

    // Assign trial variables according to randomization table.
    let trial_variables: any[] = [];

    const bylevel = stimuli.reduce((acc,stim,i)=>{
        const k = orders[order_index]![i]! - 1
        if (!acc[k])
            acc[k] = [];
        acc[k].push({image_uri: stim, blur: order[i]})
        return acc;
    }, Array(storm_config.random.blur.length));

    for (let i = 0; i < bylevel.length; i++)
        bylevel[i] = jsPsych.randomization.shuffle(bylevel[i]);

    const seq = storm_rand_kandel_trunc(
        storm_config.random.blur.length,
        storm_config.trials,
        order_index % storm_config.random.blur.length
    );

    seq.forEach((lev,i)=>{
        trial_variables.push({...bylevel[lev].pop(), trialGroup: i})
    })

    // Insert attention checks at the 1/3 and 2/3 completion marks.
    trial_variables.splice(Math.floor(storm_config.trials/3), 0, {image_uri: storm_config.url_stimuli.special[3], blur: 45, trialGroup: "attchk1"})
    trial_variables.splice(Math.floor(storm_config.trials*2/3), 0, {image_uri: storm_config.url_stimuli.special[2], blur: 0, trialGroup: "attchk2"})

    // To insert a break at the 1/2 completion mark;
    const halfway = Math.floor(storm_config.trials / 2);

    if (!PRODUCTION)
        console.log(trial_variables);

    const fixation = {
        type: jsp_key,
        stimulus: '<div style="font-size:10mm">+</div>',
        choices: 'NO_KEYS',
        trial_duration: storm_config.timing.fixation,
        on_load: ()=>{document.body.style.cursor = "none"},
        data: {
            eventname: "fixation"
        }
    };

    const break_screen = {
        timeline: [{
            type: jsp_ins,
            pages: [storm_config.messages.break],
            button_label_next: "Continue",
            show_clickable_nav: true,
            allow_backward: false,
            allow_keys: false,
            on_page_change: ()=>{modInstrDelay()},
            on_load: ()=>{modInstrDelay()},
            data: {
                eventname: "break"
            }
        }],
        conditional_function: ()=>{
            return jsPsych.evaluateTimelineVariable("trialGroup") == halfway
        }
    }

    const pres_dialog = document.getElementById("storm-presence") as HTMLDialogElement;

    function check_presence() {
        pres_dialog.showModal()
        const timeout = setTimeout(()=>{ 
            pres_dialog.close();
            abort(jsPsych, storm_config.messages.timeout);
            window.removeEventListener("click", wait_check_presence);
            window.removeEventListener("keydown", wait_check_presence);  
        }, storm_config.timing.confirm_timeout);
        pres_dialog.addEventListener("click", ()=>{
            clearTimeout(timeout);
            pres_dialog.close();
        }, { once: true });
    }

    let idle_timeout: number | undefined = undefined;
    function wait_check_presence() {
        clearTimeout(idle_timeout);
        idle_timeout = setTimeout(check_presence, storm_config.timing.timeout);
    }

    // NOTE: This section is handling various limitations of jsPsych by adding to
    // the HTML elements when the on_load event is called. Might consider rewrite
    // in a more flexible framework or plain JS.

    // Modify the instruction screens with a delay before the next button becomes available.
    function modInstrDelay() {
        if (!PRODUCTION)
            return;

        const button = document.getElementById("jspsych-instructions-next") as HTMLButtonElement;
        button.disabled = true;
        jsPsych.pluginAPI.setTimeout(()=>{button.disabled = false;}, storm_config.timing.instr);
    }

return [
    /**************************************************************************
     * Instructions
     */
    {
        timeline: [
            {
                type: jsp_ins,
                pages: storm_config.messages.instructions[0],
                button_label_next: "Continue",
                show_clickable_nav: true,
                allow_keys: false,
                on_page_change: ()=>{modInstrDelay()},
                on_load: ()=>{
                    modInstrDelay(); 
                    window.addEventListener("click", wait_check_presence);
                    window.addEventListener("keydown", wait_check_presence);
                }
            },
            {
                type: jsp_plugin_guess,
                stimulus: ()=>`${storm_config.url_stimuli.location + storm_config.url_stimuli.special[0]}`,
                style: "filter: blur(3px);",
                prompt_response: storm_config.messages.guess,
                prompt_rating: storm_config.messages.confidence,
                labels: storm_config.messages.confidence_labels,
                fixation_duration: storm_config.timing.fixation,
                stimulus_duration: storm_config.timing.stim,
                require_movement: true,
                data: {
                    eventname: "guess_confidence"
                }
            },
            {
                type: jsp_plugin_rate,
                stimulus: ()=>[
                    `${storm_config.url_stimuli.location + storm_config.url_stimuli.special[0]}`,
                    `${storm_config.url_stimuli.location + storm_config.url_stimuli.special[1]}`
                ],
                style: ["filter: blur(3px);", ""],
                prompt: storm_config.messages.curiosity,
                labels: storm_config.messages.curiosity_labels,
                slider_start: 0,
                component: "thermometer",
                stimulus_duration: storm_config.timing.clear,
                require_movement: true,
                data: {
                    eventname: "rate_curiosity"
                }
            },
            fixation,
            {
                type: jsp_ins,
                pages: storm_config.messages.instructions[1],
                button_label_next: "Continue",
                show_clickable_nav: true,
                allow_keys: false,
                on_page_change: ()=>{modInstrDelay()},
                on_load: ()=>{document.body.style.cursor = "auto"; modInstrDelay();}
            }
        ]
    },
    /**************************************************************************
     * Main Experiment Trials
     */
    {
        timeline: [
            {
                type: jsp_plugin_guess,
                stimulus: ()=>{
                    const id: string = jsPsych.evaluateTimelineVariable("image_uri");
                    const blur: number = jsPsych.evaluateTimelineVariable("blur");
                    const url = storm_config.url_stimuli.location +
                        (id.indexOf("/") < 0 ? storm_config.url_stimuli.directories[0] + "/" + id : id);

                    if (!PRODUCTION)
                        console.log("image: " + id + ", blur: " + blur);

                    return url;
                },
                style: ()=>`filter: blur(${jsPsych.evaluateTimelineVariable("blur")}px);`,
                prompt_response: storm_config.messages.guess,
                prompt_rating: storm_config.messages.confidence,
                labels: storm_config.messages.confidence_labels,
                fixation_duration: storm_config.timing.fixation,
                stimulus_duration: storm_config.timing.stim,
                trial_duration: storm_config.timing.resp1,
                require_movement: true,
                data: {
                    eventname: "guess_confidence"
                },
                on_finish: (data: any)=>{
                    data.stimfile = jsPsych.evaluateTimelineVariable("image_uri");
                    data.blur = jsPsych.evaluateTimelineVariable("blur");
                    data.trialGroup = jsPsych.evaluateTimelineVariable("trialGroup");
                }
            },
            {
                type: jsp_plugin_rate,
                stimulus: ()=>{
                    let id: string = jsPsych.evaluateTimelineVariable("image_uri");

                    // Standard ID or path?
                    if (id.indexOf("/") < 0)
                        return storm_config.url_stimuli.directories.map((dir)=>storm_config.url_stimuli.location + dir + "/" + id);

                    // If path, then assume it's a demo image.
                    if (id.indexOf("demo") != 0)
                        throw Error("Custom image path not implemented other than for demo image.");
                    
                    id = storm_config.url_stimuli.location + id;

                    return [id, id.replace("shine", "desat")];
                },
                style: ()=>[`filter: blur(${jsPsych.evaluateTimelineVariable("blur")}px);`, ""],
                prompt: storm_config.messages.curiosity,
                labels: storm_config.messages.curiosity_labels,
                slider_start: 0,
                component: "thermometer",
                stimulus_duration: storm_config.timing.clear,
                trial_duration: storm_config.timing.resp2,
                require_movement: true,
                data: {
                    eventname: "rate_curiosity"
                },
                on_finish: (data: any)=>{
                    data.stimfile = jsPsych.evaluateTimelineVariable("image_uri");
                    data.blur = jsPsych.evaluateTimelineVariable("blur");
                    data.trialGroup = jsPsych.evaluateTimelineVariable("trialGroup");
                }
            },
            break_screen
        ],
        timeline_variables: trial_variables,
        on_timeline_finish: ()=>{
            window.removeEventListener("click", wait_check_presence);
            window.removeEventListener("keydown", wait_check_presence);
            clearTimeout(idle_timeout);
        }
    }
]
};