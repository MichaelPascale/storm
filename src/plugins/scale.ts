/* scale.ts
 * Modification of the resize plugin.
 * 
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Derived from jsPsych/packages/plugin-resize/src/index.ts by Steve Chao
 * Copyright (c) 2014-2022 Joshua R. de Leeuw 
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-12-18
 */

import { JsPsych, type JsPsychPlugin, ParameterType, type TrialType } from "jspsych";

const CSSPXMM = 96 / 25.4;

const info = <const>{
  name: "plugin-scale",
  version: VERSION,
  parameters: {
    // Default dimensions are that of a standard credit card (ISO/IEC 7810 ID-1).
    item_height: {
      type: ParameterType.FLOAT,
      default: 53.98,
    },
    item_width: {
      type: ParameterType.FLOAT,
      default: 85.6,
    },
    prompt: {
      type: ParameterType.HTML_STRING,
      default: null,
    },
    pixels_per_unit: {
      type: ParameterType.FLOAT,
      default: CSSPXMM,
    },
    starting_size: {
      type: ParameterType.FLOAT,
      default: 85.6 * CSSPXMM,
    },
    button_label: {
      type: ParameterType.STRING,
      default: "Continue",
    },
  },
  data: {
    final_width_px: {
      type: ParameterType.FLOAT,
    },
    scale_factor: {
      type: ParameterType.FLOAT,
    },
  }
};

type Info = typeof info;

class jsp_plugin_scale implements JsPsychPlugin<Info> {
  static info = info;

  constructor(private jsPsych: JsPsych) {}

  trial(display_element: HTMLElement, trial: TrialType<Info>) {
    var aspect_ratio = trial.item_width! / trial.item_height!;

    // variables to determine div size
    if (trial.item_width! >= trial.item_height!) {
      var start_div_width = trial.starting_size as number;
      var start_div_height = Math.round(trial.starting_size! / aspect_ratio);
    } else {
      var start_div_height = trial.starting_size as number;
      var start_div_width = Math.round(trial.starting_size! * aspect_ratio);
    }

    // create html for display
    var html =
      '<div id="jspsych-resize-div" style="outline: 2px solid steelblue; height: ' +
      start_div_height +
      "px; width:" +
      start_div_width +
      'px; margin: 7px auto; background-color: lightsteelblue; position: relative;">';
    html +=
      '<div id="jspsych-resize-handle" style="cursor: nwse-resize; background-color: steelblue; width: 10px; height: 10px; border: 2px solid lightsteelblue; position: absolute; bottom: 0; right: 0;"></div>';
    html += "</div>";
    if (trial.prompt !== null) {
      html += trial.prompt;
    }
    html += '<a class="jspsych-btn" id="jspsych-resize-btn">' + trial.button_label + "</a>";

    // render
    display_element.innerHTML = html;

    // function to end trial
    const end_trial = () => {
      // clear document event listeners
      document.removeEventListener("mousemove", resizeevent);
      document.removeEventListener("mouseup", mouseupevent);

      // finishes trial

      var trial_data = {
        final_height_px: final_height_px,
        final_width_px: final_width_px,
        scale_factor: scale_factor,
      };

      this.jsPsych.finishTrial(trial_data);
    };

    // listens for the click
    document.getElementById("jspsych-resize-btn")?.addEventListener("click", () => {
      scale();
      end_trial();
    });

    var dragging = false;
    var origin_x: number, origin_y: number;
    var cx: number, cy: number;

    var mousedownevent = (e: MouseEvent) => {
      e.preventDefault();
      dragging = true;
      origin_x = e.pageX;
      origin_y = e.pageY;
      cx = parseInt(scale_div.style.width);
      cy = parseInt(scale_div.style.height);
    };

    (display_element
      .querySelector("#jspsych-resize-handle") as HTMLElement)
      .addEventListener("mousedown", mousedownevent);

    var mouseupevent = (e: Event) => {
      dragging = false;
    };

    document.addEventListener("mouseup", mouseupevent);

    var scale_div: HTMLDivElement = display_element.querySelector("#jspsych-resize-div") as HTMLDivElement;

    var resizeevent = (e: MouseEvent) => {
      if (dragging) {
        var dx = e.pageX - origin_x;
        var dy = e.pageY - origin_y;

        if (Math.abs(dx) >= Math.abs(dy)) {
          scale_div.style.width = Math.round(Math.max(20, cx + dx * 2)) + "px";
          scale_div.style.height = Math.round(Math.max(20, cx + dx * 2) / aspect_ratio) + "px";
        } else {
          scale_div.style.height = Math.round(Math.max(20, cy + dy * 2)) + "px";
          scale_div.style.width = Math.round(aspect_ratio * Math.max(20, cy + dy * 2)) + "px";
        }
      }
    };

    document.addEventListener("mousemove", resizeevent);

    // scales the stimulus
    var scale_factor: number;
    var final_height_px: number, final_width_px: number;
    function scale() {
      final_width_px = scale_div.offsetWidth;
      //final_height_px = scale_div.offsetHeight;

      var pixels_unit_screen = final_width_px / trial.item_width!;

      scale_factor = pixels_unit_screen / trial.pixels_per_unit!;
      document.body.style.zoom = scale_factor.toFixed(3);
    }
  }
}

export default jsp_plugin_scale;