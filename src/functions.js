import { apiUrl } from "./helpers/baseUrl";
import { createAuthClient } from './helpers/authClient.mjs';

export const authClient = createAuthClient({
    fetch: (...args) => fetch(...args), storage: localStorage, url: apiUrl,
    notify: () => window.dispatchEvent(new Event('auth-state-changed')),
});

export function getToday() {// Get the current day's name
    const days = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
    const today = days[new Date().getDay()];
    return today;
}

export function parseTime(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return new Date(new Date().setHours(hours, minutes, 0, 0));
};

export function getTimeSlotBelow(x, y) {
    let elements = document.elementsFromPoint(x, y);
    let timeSlot = elements.find(element =>
        element.classList.contains('time-slot') && element.parentElement.classList.contains('time-slots')
    );
    return timeSlot;
}

export function getDraggableBelow(x, y, target) {
    let elements = document.elementsFromPoint(x, y);
    let draggable = elements.find(element =>
        element.classList.contains('session') && element !== target
    );
    return draggable;
}



export async function apiRequest(
    endpoint,
    data = {},
    updateState = () => {},
    method = 'POST',
    additionalHeaders = {}
) {

    try {
        const responseData = await authClient.request(endpoint, data, method, additionalHeaders);
        if (typeof updateState === 'function') updateState(responseData);
        return responseData;
    } catch (error) {
        if (method !== 'GET') window.dispatchEvent(new CustomEvent('api-operation-failed', {
            detail: 'Endringen ble ikke bekreftet. Kontroller oversikten før du prøver igjen. ' + error.message,
        }));
        throw error;
    }
}


export function updateTime(data, updateDataEntry) {
    return apiRequest(
        'update/time',
        {
            id: data.id,
            slot: data.slot,
            fra: data.fra,
            til: data.til,
            computer: data.computer,
        },
        (responseData) => updateDataEntry({ ...data, ...responseData })
    );
}

export function updateName(data, newName, updateDataEntry) {
    return apiRequest(
        'update/name',
        { id: data.id, navn: newName },
        (responseData) => updateDataEntry({ ...data, navn: newName })
    );
}

export function updateLnr(data, newLnr, updateDataEntry) {
    return apiRequest(
        'update/lnr',
        { id: data.id, lnr: newLnr },
        (responseData) => updateDataEntry({ ...data, lnr: newLnr })
    );
}

export function updateStatus(data, newStatus, updateDataEntry) {
    return apiRequest(
        'update/status',
        { id: data.id, status: newStatus },
        (responseData) => updateDataEntry({ ...data, status: newStatus })
    );
}

export function deleteSession(session, removeDataEntry) {
    return apiRequest(
        'delete',
        { id: session.id },
        () => removeDataEntry(session.id)
    );
}

export function save(data, addDataEntry) {
    console.log(data);
    return apiRequest(
        'save',
        {
            time_slot: data.timeSlot,
            navn: data.name,
            lnr: data.lnr,
            fra: data.fra,
            til: data.til,
            status: 'scheduled',
            computer: data.computer
        },
        (responseData) => {
            if (addDataEntry && responseData.session) {
                addDataEntry(responseData.session);
            }
        }
    );
}

export function getSessions(setData){
    return apiRequest(
        'data',
        {},
        (responseData) => {
            setData(responseData);
        },
        'GET'
    );
}



export async function login(username, password) {
    return authClient.login(username, password);
}

export async function logout() {
    return authClient.logout();
}

export function checkForValidDrop(event, getTimeSlotBelow, getDraggableBelow) {
    const timeSlot = getTimeSlotBelow(event.clientX, event.clientY);
    if (timeSlot) {
        const timeSlotData = timeSlot.dataset;
        const draggableBelow = getDraggableBelow(event.clientX, event.clientY, event.target);
        const draggableAfter = getDraggableBelow(event.clientX, event.clientY + timeSlot.clientHeight + 5, event.target);
        const draggableBelow2 = getDraggableBelow(event.clientX + 1, event.clientY, event.target);
        const draggableAfter2 = getDraggableBelow(event.clientX + 1, event.clientY + timeSlot.clientHeight + 5, event.target);
        const timeSlotAfter = getTimeSlotBelow(event.clientX, event.clientY + timeSlot.clientHeight + 5);

        if (draggableAfter === undefined && draggableBelow === undefined &&
            draggableAfter2 === undefined && draggableBelow2 === undefined &&
            timeSlotAfter !== undefined) {
            return timeSlotData;
        }
    }
    return null;
}