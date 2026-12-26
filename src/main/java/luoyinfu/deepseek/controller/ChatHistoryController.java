package luoyinfu.deepseek.controller;


import lombok.RequiredArgsConstructor;
import luoyinfu.deepseek.repository.ChatHistoryRepository;
import org.jspecify.annotations.Nullable;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.Message;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

@RequiredArgsConstructor
@RestController
@RequestMapping("/ai/chat/history")
public class ChatHistoryController {

    private final ChatMemory chatMemory;

    private final ChatHistoryRepository chatHistoryRepository;

    @GetMapping("/{type}")
    public List<String> getChatHistory(@PathVariable String type){
        return chatHistoryRepository.getIdsByType(type);
    }

    @GetMapping("/type/{conversationId}")
    public List<Map<String, String>> getMessageChatMemoryRepository(@PathVariable String conversationId){
        List<Message> messages = chatMemory.get(conversationId);
        if(messages.isEmpty()){
            return List.of();
        }
        return messages.stream().map(s-> new HashMap<>(Map.of( s.getMessageType().getValue(), s.getText()==null?"":s.getText())))
                .collect(Collectors.toList());

    }
}
