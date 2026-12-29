package edu.learnsphere.events;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.events.user.UserRegisteredEvent;
import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.events.user.UserUpdatedEvent;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EventEnvelopeTest {

    private final ObjectMapper mapper = EventObjectMapperFactory.create();

    @Test
    void shouldSerializeAndDeserializeUserRegisteredEventEnvelope() throws Exception {
        UserRegisteredEvent payload = new UserRegisteredEvent(
            "usr-123", "Aarav Mehta", "aarav@learnsphere.edu", "STUDENT", "Learner"
        );
        EventEnvelope<UserRegisteredEvent> envelope = EventEnvelope.of(
            UserRegisteredEvent.EVENT_TYPE, UserRegisteredEvent.VERSION, "auth-service", "trace-1", payload
        );

        String json = mapper.writeValueAsString(envelope);
        assertNotNull(json);
        assertFalse(json.contains("password"));

        EventEnvelope<UserRegisteredEvent> decoded = mapper.readValue(
            json, new TypeReference<>() {}
        );
        assertEquals(envelope.eventId(), decoded.eventId());
        assertEquals("UserRegistered", decoded.eventType());
        assertEquals(1, decoded.version());
        assertEquals("auth-service", decoded.source());
        assertEquals("usr-123", decoded.payload().userId());
        assertEquals("STUDENT", decoded.payload().role());
    }

    @Test
    void shouldSerializeStatusAndUpdateEvents() throws Exception {
        EventEnvelope<UserUpdatedEvent> updated = EventEnvelope.of(
            UserUpdatedEvent.EVENT_TYPE, UserUpdatedEvent.VERSION, "user-service", null,
            new UserUpdatedEvent("usr-1", "Maya", "Engineer", "Austin")
        );
        EventEnvelope<UserStatusChangedEvent> status = EventEnvelope.of(
            UserStatusChangedEvent.EVENT_TYPE, UserStatusChangedEvent.VERSION, "user-service", "tr-9",
            new UserStatusChangedEvent("usr-1", "SUSPENDED", "adm-1")
        );

        assertNotNull(updated.traceId());
        assertTrue(mapper.writeValueAsString(status).contains("SUSPENDED"));
    }
}
