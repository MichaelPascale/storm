/* init.ts
 * Defines a jspsych experiment, loads plugins, etc.
 *
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-02
 */

import {initJsPsych} from 'jspsych';
import jsp_browser from '@jspsych/plugin-browser-check';
import jsp_preload from '@jspsych/plugin-preload';
import jsp_fullscr from '@jspsych/plugin-fullscreen';
import jsp_callfn  from '@jspsych/plugin-call-function';
import jsp_webgazer_extension from '@jspsych/extension-webgazer';
import jsp_webgazer_init from '@jspsych/plugin-webgazer-init-camera';
import jsp_webgazer_cal from '@jspsych/plugin-webgazer-calibrate';
import jsp_webgazer_val from '@jspsych/plugin-webgazer-validate';
import jsp_html from '@jspsych/plugin-html-keyboard-response';
import jsp_button from '@jspsych/plugin-html-button-response';

import storm_config from "./config.json" with {type: "json"};
import storm_stimuli from "./stimuli.json" with {type: "json"};
import {storm_save} from "./data";
import storm_experiment from './experiment';
import jsp_plugin_ident from './plugins/ident';

console.log(BUILD);

document.title = storm_config.webtitle ?? storm_config.name;

const params = new URLSearchParams(window.location.search);
const savemode = params.get("save") || "post";

// Alert the user if there is an error, but obscure the details.
// If a jsPsych extension is loaded, errors may originate in an async
// context. Therefore this should also run for promise rejections
const onerror = (evt: ErrorEvent | PromiseRejectionEvent)=>{
    if (PRODUCTION) {
        evt.preventDefault()
        console.log("The application hit an error and had to stop.");
        alert(storm_config.messages.error);
        return;
    }

    if (evt instanceof ErrorEvent)
        alert(evt.error.message);
    else
        alert(evt.reason.message);
};

window.addEventListener("error", onerror);
window.addEventListener("unhandledrejection", onerror);

// if (!params.has("ord"))
//     alert("ERRROR")
// else
// var d: number = parseInt(params.get("ord"));
// params.getAll("");

window.addEventListener("error", (event) => {
    alert(storm_config.messages.error);
    return true;
});

if (PRODUCTION) {
    // Prevent access on non-HTTPS connections, and ensure crypto is available.
    if (!window.isSecureContext)
        throw Error("Application not secure.");

    // Prevent accidental reloading.
    window.addEventListener("beforeunload", (event) => {
        event.preventDefault();
    });
}

// A random unique identifier for this session to be stored with data files.
const session_id = crypto.randomUUID();
console.log("Session: " + session_id);


// Find the stimulus set to be used.
const set_index = Number.parseInt(params.get("set") || "0");
if (Number.isNaN(set_index) || set_index < 0 || set_index >= storm_stimuli.length)
    throw Error("Invalid stimulus set parameter.");
    
const stimuli_set = storm_stimuli[set_index];
if (!stimuli_set || stimuli_set.length != storm_config.trials)
    throw Error("Invalid stimuli file or set/order parameter.");

// Global variable to track the most recent trial start. See below.
let time_trial_start: number;

const jsPsych = initJsPsych({
    extensions: [
        {type: jsp_webgazer_extension}
    ],
    on_trial_start: ()=>{
        time_trial_start=Date.now(); // NOTE: Data property does not exist at trial_start.
    },
    on_trial_finish: (data: any)=>{
        data.time_trial_start = time_trial_start;
        data.time_trial_finish=Date.now();
    }
});

const timeline: any[] = [];


// Verify that the participant is using a compatible device and browser.
timeline.push({
    type: jsp_browser,
    inclusion_function: (detected: any) => {
        if (params.has("ignorechecks"))
            return true;

        if (params.has("webgazer") && detected.browser == "firefox")
            alert("The eyetracking feature is not compatible with Firefox. You may proceed but the data quality will be poor. Please use Chrome if you wish to help test this feature.");

        return ['chrome', 'firefox'].includes(detected.browser) && !detected.mobile;
    },
    exclusion_message: (detected: any) => {
        if (detected.mobile)
            return storm_config.messages.exclude_device;
        
        return storm_config.messages.exclude_browser;
    }
});

// Record session information.
timeline.push({
    type: jsp_plugin_ident,
    session: session_id,
    date: () => jsPsych.getStartTime().toISOString(),
    files: {
        config: CONFIG_FILE_HASH,
        stimuli: STIMULI_FILE_HASH,
        order: ORDER_FILE_HASH
    },
    experiment: storm_config,
    stimuli: stimuli_set
});

// Load the stimuli.
timeline.push({ 
    type: jsp_preload, 
    // auto_preload: true, // Not using image plugin, so must list images used in html blocks.
    images: [
        storm_config.url_stimuli.directories.flat().map(dir=>stimuli_set.map(
            stim => storm_config.url_stimuli.location + dir + "/" + stim
        )),
        storm_config.url_stimuli.special.map(uri=>storm_config.url_stimuli.location + uri)
    ].flat(),
    message: storm_config.messages.loading,
    show_progress_bar: true ,
    continue_after_error: false,
    show_detailed_errors: !PRODUCTION,
    error_message: storm_config.messages.error
} )

let webgazer_enabled = false;
// Enable webgazer if it is requested in the query and required in the config.
if (params.has("webgazer")) {
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (devices.find(device => device.kind == "videoinput")) {
        webgazer_enabled = true;
        timeline.push({type: jsp_webgazer_init});
    } else if (storm_config.require.webcam) {
        throw Error(storm_config.messages.exclude_camera);
    }
}

// All checks have passed. Save the data collected in the initialization trails.
timeline.push({
    type: jsp_callfn,
    async: true,
    func: (done: Function) => {
        storm_save(jsPsych.data.get(), `${session_id}-session`, "json", savemode, done)
    }
});

// Enter fullscreen.
if (PRODUCTION) {
    timeline.push({
        type: jsp_fullscr,
        fullscreen_mode: true,
        message: storm_config.messages.fullscreen,
        button_label: "Begin Experiment",
        delay_after: 1500
    });
}

// Begin webgazer calibration.
if (webgazer_enabled) {
    timeline.push(
        {
            type: jsp_button,
            stimulus: "On the next screen you will see nine calibration points. Click each of them.",
            choices: ["Calibrate"]
        },
        {
            type: jsp_webgazer_cal,
            // repetitions_per_point: 2,
            randomize_calibration_order: true
        },
        {
            type: jsp_button,
            stimulus: "The next screen will validate the calibration. Simply look at each of the points as they appear.",
            choices: ["Validate"]
        },
        {
            type: jsp_webgazer_val,
            show_validation_data: params.get("webgazer") == "debug",
            on_finish: (data: any)=>{
                const pct = data.percent_in_roi as Array<number>;
                console.log("Webgazer Avg. Predicted Within ROIs: ", pct.reduce((x,y)=>x+y)/pct.length, "%");
            }
        },
        {
            type: jsp_callfn,
            async: true,
            func: (done: Function) => {
                storm_save(jsPsych.data.getLastTrialData(), `${session_id}-webgazer_validation`, "json", savemode, done)
            }
        }
    );
}

// The main experiment timeline.
const experiment_timeline: any[] = storm_experiment(jsPsych, params, stimuli_set, set_index, webgazer_enabled);

// At the end of the experiment timeline, collect just that timeline's data as a CSV.
experiment_timeline.push({
    type: jsp_callfn,
    async: true,
    func: (done: Function) => {
        const data = jsPsych.data.getLastTimelineData();
        data.addToAll({session: session_id});
        storm_save(jsPsych.data.getLastTimelineData(), `${session_id}-data`, "csv", savemode, done)
    }
})

timeline.push(experiment_timeline);

if (webgazer_enabled) {
    timeline.push([
        {
            type: jsp_button,
            stimulus: "The next screen will validate the eyetracking calibration again. Simply look at each of the points as they appear.",
            choices: ["Validate"]
        },
        {
            type: jsp_webgazer_val,
            show_validation_data: params.get("webgazer") == "debug",
            on_finish: (data: any)=>{
                const pct = data.percent_in_roi as Array<number>;
                console.log("Webgazer Avg. Predicted Within ROIs: ", pct.reduce((x,y)=>x+y)/pct.length, "%");
            }
        },
        {
            type: jsp_callfn,
            async: true,
            func: (done: Function) => {
                storm_save(jsPsych.data.getLastTrialData(), `${session_id}-webgazer_validation`, "json", savemode, done)
            }
        }
    ])
}

if (PRODUCTION)
    timeline.push({type: jsp_fullscr, fullscreen_mode: false});

timeline.push({
    type: jsp_callfn,
    async: true,
    func: (done: Function) => {
        storm_save(jsPsych.data.getInteractionData(), `${session_id}-interactions`, "csv", savemode, done)
    }
});

if (storm_config.url_redirect) {
    timeline.push({
        type: jsp_html,
        stimulus: storm_config.messages.completion,
        choices: 'ALL_KEYS',
        trial_duration: 3000,
        on_finish: function() {
            window.location.replace(storm_config.url_redirect + window.location.search)
        }
    });
} else {
    timeline.push({
        type: jsp_html,
        stimulus: storm_config.messages.completion,
        choices: 'NO_KEYS'
    });
}


jsPsych.run(timeline);
